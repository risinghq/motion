/**
 * Runs the compare page's benchmark in Chromium under a trace and reports where
 * each library spends the main thread. Run it with `bun run perf` from the
 * repository root; .github/profiling.md explains the output.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { originalPositionFor, TraceMap } from "@jridgewell/trace-mapping";
import { chromium, type Page } from "@playwright/test";

import { pageUrl } from "../base.ts";

const site = fileURLToPath(new URL("..", import.meta.url));
const repository = fileURLToPath(new URL("../..", import.meta.url));
const port = 4391;
const origin = `http://127.0.0.1:${port}`;

/** The first part of a run, where each library creates and starts its animations. */
const startupMs = 500;

const categories = [
  "toplevel",
  "devtools.timeline",
  "disabled-by-default-devtools.timeline",
  "blink.user_timing",
  "blink.animations",
  "v8",
  "v8.execute",
  "disabled-by-default-v8.cpu_profiler",
  "disabled-by-default-v8.gc",
];

type TraceEvent = {
  name: string;
  cat: string;
  ph: string;
  pid: number;
  tid: number;
  ts: number;
  dur?: number;
  id?: string;
  args?: Record<string, any>;
};

type CallFrame = {
  functionName: string;
  url: string;
  lineNumber: number;
  columnNumber: number;
};

type Frame = { name: string; source: string; owner: string };
type Sample = { ts: number; ms: number; stack: Frame[] };
/** One library's run: mount from `start` to `mountEnd`, frames to `end`, teardown to `unmountEnd`. */
type Window = {
  library: string;
  start: number;
  mountEnd: number;
  end: number;
  unmountEnd: number;
};
type Row = {
  library: string;
  mount: number;
  fps: number;
  p95: number;
  longest: number;
  unmount: number;
};

// ---------------------------------------------------------------- run

function startPreview(): ChildProcess {
  return spawn(
    "bunx",
    [
      "vite",
      "preview",
      "--host",
      "127.0.0.1",
      "--port",
      String(port),
      "--strictPort",
    ],
    { cwd: site, stdio: "ignore" },
  );
}

async function waitForServer(url: string): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`no server at ${url}`);
}

/** Presses Run `runs` times and returns the table rows of every run. */
async function runBench(
  page: Page,
  count: number,
  runs: number,
): Promise<Row[]> {
  const bench = page.locator("[data-demo=bench]");
  await bench.locator("#bench-count").selectOption(String(count));
  const button = bench.getByRole("button");
  const rows: Row[] = [];
  for (let run = 0; run < runs; run++) {
    await button.click();
    await bench.locator("tr[data-library]").nth(1).waitFor({ timeout: 60_000 });
    await page.waitForFunction(
      () =>
        document.querySelector("[data-demo=bench] button")?.textContent ===
        "Run",
    );
    rows.push(
      ...(await bench.locator("tr[data-library]").evaluateAll((trs) =>
        trs.map((tr) => {
          const metric = (name: string) =>
            Number.parseFloat(
              tr.querySelector(`[data-metric=${name}]`)?.textContent ?? "",
            );
          return {
            library: tr.getAttribute("data-library") ?? "",
            mount: metric("mount"),
            fps: metric("fps"),
            p95: metric("p95"),
            longest: metric("longest"),
            unmount: metric("unmount"),
          };
        }),
      )),
    );
  }
  return rows;
}

// ---------------------------------------------------------------- trace

/** The renderer thread that ran the page: the one that recorded the bench measures. */
function mainThread(events: TraceEvent[]): { pid: number; tid: number } {
  const measure = events.find(
    (event) => event.name.startsWith("bench ") && event.ph === "b",
  );
  if (!measure) throw new Error("the trace has no bench measures");
  const thread = events.find(
    (event) =>
      event.ph === "M" &&
      event.name === "thread_name" &&
      event.pid === measure.pid &&
      event.args?.name === "CrRendererMain",
  );
  if (!thread) throw new Error("the trace has no renderer main thread");
  return { pid: thread.pid, tid: thread.tid };
}

/** Pairs the `bench LIBRARY mount` and `bench LIBRARY run` measures into windows. */
function windows(events: TraceEvent[]): Window[] {
  const spans = new Map<string, Array<{ start: number; end: number }>>();
  const open = new Map<string, number[]>();
  for (const event of events) {
    if (event.cat !== "blink.user_timing" || !event.name.startsWith("bench "))
      continue;
    if (event.ph === "b")
      open.set(event.name, [...(open.get(event.name) ?? []), event.ts]);
    if (event.ph === "e") {
      const start = open.get(event.name)?.shift();
      if (start === undefined) continue;
      spans.set(event.name, [
        ...(spans.get(event.name) ?? []),
        { start, end: event.ts },
      ]);
    }
  }
  const result: Window[] = [];
  for (const [name, runs] of spans) {
    if (!name.endsWith(" run")) continue;
    const library = name.slice("bench ".length, -" run".length);
    const mounts = spans.get(`bench ${library} mount`) ?? [];
    const unmounts = spans.get(`bench ${library} unmount`) ?? [];
    runs.forEach((run, index) =>
      result.push({
        library,
        start: run.start,
        end: run.end,
        mountEnd: mounts[index]?.end ?? run.start,
        unmountEnd: unmounts[index]?.end ?? run.end,
      }),
    );
  }
  return result.sort((a, b) => a.start - b.start);
}

/**
 * Who a repository-relative source belongs to: a package, `site` or
 * `solid-motion`. Bun nests packages as `node_modules/.bun/NAME@V/node_modules/NAME`,
 * so the last `node_modules` segment names the package.
 */
function ownerOf(source: string): string {
  const match = /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(source);
  if (match) return match[1]!;
  if (source.startsWith("site/")) return "site";
  if (source.startsWith("src/")) return "solid-motion";
  return "(unmapped)";
}

/** Resolves profile call frames through the build's source maps. */
function frameResolver(dist: string) {
  const maps = new Map<string, TraceMap | null>();
  const mapFor = (url: string) => {
    if (!maps.has(url)) {
      const path = new URL(url).pathname;
      try {
        const file = join(dist, `${path}.map`);
        // With the map's own path, the sources resolve to absolute paths.
        maps.set(url, new TraceMap(readFileSync(file, "utf8"), file));
      } catch {
        maps.set(url, null);
      }
    }
    return maps.get(url) ?? null;
  };
  const cache = new Map<string, Frame>();
  return (frame: CallFrame): Frame => {
    const key = `${frame.url}:${frame.lineNumber}:${frame.columnNumber}:${frame.functionName}`;
    const known = cache.get(key);
    if (known) return known;
    let resolved: Frame;
    if (!frame.url?.startsWith(origin)) {
      const bucket = frame.functionName.startsWith("(")
        ? frame.functionName
        : "(native)";
      resolved = {
        name: frame.functionName || "(anonymous)",
        source: frame.url,
        owner: bucket,
      };
    } else {
      const map = mapFor(frame.url);
      const position = map
        ? originalPositionFor(map, {
            line: frame.lineNumber + 1,
            column: frame.columnNumber,
          })
        : null;
      const source = position?.source
        ? relative(repository, position.source)
        : frame.url;
      resolved = {
        name: frame.functionName || position?.name || "(anonymous)",
        source: position?.line ? `${source}:${position.line}` : source,
        owner: ownerOf(source),
      };
    }
    cache.set(key, resolved);
    return resolved;
  };
}

/** Rebuilds the main thread's CPU samples, each with its stack and its share of time. */
function samples(
  events: TraceEvent[],
  thread: { pid: number; tid: number },
  resolve: (frame: CallFrame) => Frame,
): Sample[] {
  const profile = events.find(
    (event) =>
      event.name === "Profile" &&
      event.pid === thread.pid &&
      event.tid === thread.tid,
  );
  if (!profile)
    throw new Error("the trace has no CPU profile for the main thread");
  const nodes = new Map<number, { frame: CallFrame; parent?: number }>();
  const times: Array<{ ts: number; node: number }> = [];
  let ts = profile.args!.data.startTime as number;
  for (const event of events) {
    if (
      event.name !== "ProfileChunk" ||
      event.id !== profile.id ||
      event.pid !== profile.pid
    )
      continue;
    const data = event.args!.data;
    for (const node of data.cpuProfile?.nodes ?? []) {
      nodes.set(node.id, { frame: node.callFrame, parent: node.parent });
    }
    const ids: number[] = data.cpuProfile?.samples ?? [];
    const deltas: number[] = data.timeDeltas ?? [];
    ids.forEach((node, index) => {
      ts += deltas[index] ?? 0;
      times.push({ ts, node });
    });
  }
  const stacks = new Map<number, Frame[]>();
  const stackOf = (id: number): Frame[] => {
    const known = stacks.get(id);
    if (known) return known;
    const node = nodes.get(id);
    const stack = node
      ? [
          resolve(node.frame),
          ...(node.parent === undefined ? [] : stackOf(node.parent)),
        ]
      : [];
    stacks.set(id, stack);
    return stack;
  };
  return times.map((time, index) => ({
    ts: time.ts,
    ms: ((times[index + 1]?.ts ?? time.ts) - time.ts) / 1000,
    stack: stackOf(time.node).filter((frame) => frame.name !== "(root)"),
  }));
}

const scripting = new Set([
  "FunctionCall",
  "FireAnimationFrame",
  "TimerFire",
  "RunMicrotasks",
  "EventDispatch",
  "EvaluateScript",
  "v8.callFunction",
]);

type Render = {
  busy: number;
  style: number;
  layout: number;
  paint: number;
  gc: number;
  forced: Array<{ name: string; ms: number; at: string }>;
  /** Every trace event by name; nested events count inside their parents too. */
  events: Map<string, { ms: number; count: number }>;
  /** Blink's compositing checks on animations, by the reasons they failed. */
  compositing: Map<string, number>;
};

/** Main-thread time in `[from, to)`, split into style, layout, paint and GC. */
function rendering(
  events: TraceEvent[],
  thread: { pid: number; tid: number },
  from: number,
  to: number,
  profile: Sample[],
): Render {
  // Each event counts only its part inside the window. The mount runs in the
  // click's task, which starts before `from`, and the teardown runs inside the
  // last frame's task, after `to`.
  const own = events
    .filter(
      (event) =>
        event.pid === thread.pid &&
        event.tid === thread.tid &&
        event.ph === "X" &&
        event.ts < to &&
        event.ts + (event.dur ?? 0) > from,
    )
    .map((event) => {
      const ts = Math.max(event.ts, from);
      return {
        ...event,
        ts,
        dur: Math.min(event.ts + (event.dur ?? 0), to) - ts,
      };
    });
  const ms = (names: string[]) =>
    own
      .filter((event) => names.includes(event.name))
      .reduce((sum, event) => sum + event.dur, 0) / 1000;
  const js = own.filter((event) => scripting.has(event.name));
  const inside = (event: TraceEvent) =>
    js.some((outer) => outer.ts <= event.ts && event.ts < outer.ts + outer.dur);
  const forced = own
    .filter(
      (event) =>
        (event.name === "UpdateLayoutTree" || event.name === "Layout") &&
        inside(event),
    )
    .map((event) => {
      // The caller comes from a profile sample inside the event: the timeline's
      // own stack traces cost tens of microseconds per timer call and skew the profile.
      const sample = profile.find(
        (s) => s.ts >= event.ts && s.ts <= event.ts + event.dur,
      );
      const top = sample?.stack.find((frame) => !frame.owner.startsWith("("));
      return {
        name: event.name,
        ms: event.dur / 1000,
        at: top ? `${top.name} ${top.source}` : "(no sample)",
      };
    });
  return {
    busy: ms(["RunTask"]),
    style: ms(["UpdateLayoutTree"]),
    layout: ms(["Layout"]),
    paint: ms(["PrePaint", "Paint", "Layerize", "Commit", "UpdateLayer"]),
    gc: ms(["MinorGC", "MajorGC", "V8.GC_SCAVENGER", "V8.GC_MARK_COMPACTOR"]),
    forced,
    events: byName(own),
    compositing: compositing(
      events.filter(
        (event) =>
          event.pid === thread.pid && event.ts >= from && event.ts < to,
      ),
    ),
  };
}

/**
 * Blink's reasons for running an animation on the main thread instead of the
 * compositor, by bit of the trace's `compositeFailed` mask. The names follow
 * DevTools' front_end/models/trace/insights/CLSCulprits.ts; bit 8 is obsolete.
 */
const compositeFailures: Array<[number, string]> = [
  [0, "accelerated animations disabled"],
  [1, "effect suppressed by DevTools"],
  [2, "invalid animation or effect"],
  [3, "unsupported timing parameters"],
  [4, "non-replace composite mode"],
  [5, "target has invalid compositing state"],
  [6, "target has incompatible animations"],
  [7, "target has CSS offset"],
  [9, "affects non-CSS properties"],
  [10, "transform property cannot be accelerated on target"],
  [11, "transform depends on box size"],
  [12, "filter may move pixels"],
  [13, "unsupported CSS property"],
  [15, "mixed keyframe value types"],
  [16, "timeline source has invalid compositing state"],
  [17, "no visible change"],
  [18, "affects an !important property"],
  [19, "SVG target has an independent transform property"],
];

/** Animations Blink started in `events`, counted by why each was not composited. */
function compositing(events: TraceEvent[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const event of events) {
    if (event.name !== "Animation" || event.ph !== "n") continue;
    const mask: number | undefined = event.args?.data?.compositeFailed;
    if (mask === undefined) continue;
    const reasons = compositeFailures
      .filter(([bit]) => mask & (1 << bit))
      .map(([, name]) => name);
    const key = reasons.length > 0 ? reasons.join(", ") : "composited";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

function byName(
  events: TraceEvent[],
): Map<string, { ms: number; count: number }> {
  const totals = new Map<string, { ms: number; count: number }>();
  for (const event of events) {
    const entry = totals.get(event.name) ?? { ms: 0, count: 0 };
    entry.ms += (event.dur ?? 0) / 1000;
    entry.count += 1;
    totals.set(event.name, entry);
  }
  return totals;
}

// ---------------------------------------------------------------- report

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]!
    : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

const fixed = (value: number) => value.toFixed(1);

/** Sums `ms` per key over the samples, divided by the number of runs. */
function tally(entries: Array<[string, number]>, runs: number, limit: number) {
  const totals = new Map<string, number>();
  for (const [key, ms] of entries) totals.set(key, (totals.get(key) ?? 0) + ms);
  return [...totals]
    .map(([key, ms]) => [key, ms / runs] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit);
}

/**
 * The layer each library adds over motion-dom, which both share. A difference
 * between the libraries lives here or in what it asks the browser to do.
 */
const bindings = new Set(["solid-motion", "framer-motion"]);

/** Profile buckets that are not a function: idle, the browser's own work and GC. */
const vmBuckets = new Set([
  "(idle)",
  "(program)",
  "(garbage collector)",
  "(root)",
]);

const describe = (frame: Frame) => {
  if (vmBuckets.has(frame.name)) return frame.name;
  if (frame.owner === "(native)") return `${frame.name} (native)`;
  return `${frame.name} ${frame.source} (${frame.owner})`;
};

const ownerTimes = (list: Sample[]) =>
  list.map((s) => [s.stack[0]?.owner ?? "(idle)", s.ms] as [string, number]);

function section(
  library: string,
  rows: Row[],
  runs: Window[],
  all: Sample[],
  renders: Array<{ startup: Render; steady: Render }>,
): string {
  const lines: string[] = [`## ${library}`, ""];
  const ofRun = (from: number, to: number) =>
    all.filter((sample) => sample.ts >= from && sample.ts < to);
  const startup = runs.flatMap((run) =>
    ofRun(run.start, Math.min(run.end, run.start + startupMs * 1000)),
  );
  const whole = runs.flatMap((run) => ofRun(run.start, run.end));
  const mount = runs.flatMap((run) => ofRun(run.start, run.mountEnd));
  const unmount = runs.flatMap((run) => ofRun(run.end, run.unmountEnd));
  const steadySeconds = median(
    runs.map((run) => (run.end - run.start) / 1e6 - startupMs / 1000),
  );
  const js = (list: Sample[]) =>
    list
      .filter((sample) => !sample.stack[0]?.owner.startsWith("("))
      .reduce((sum, s) => sum + s.ms, 0) / runs.length;

  lines.push(
    "| Metric | Median |",
    "| --- | --- |",
    `| Mount, synchronous (ms) | ${fixed(median(rows.map((row) => row.mount)))} |`,
    `| Frames per second | ${fixed(median(rows.map((row) => row.fps)))} |`,
    `| 95th percentile frame (ms) | ${fixed(median(rows.map((row) => row.p95)))} |`,
    `| Longest frame (ms) | ${fixed(median(rows.map((row) => row.longest)))} |`,
    `| Unmount, synchronous (ms) | ${fixed(median(rows.map((row) => row.unmount)))} |`,
    `| Main thread busy, first ${startupMs} ms (ms) | ${fixed(median(renders.map((r) => r.startup.busy)))} |`,
    `| JavaScript, first ${startupMs} ms (ms) | ${fixed(js(startup))} |`,
    `| Main thread busy after that (ms per s) | ${fixed(median(renders.map((r) => r.steady.busy)) / steadySeconds)} |`,
    `| JavaScript after that (ms per s) | ${fixed((js(whole) - js(startup)) / steadySeconds)} |`,
    `| Style, first ${startupMs} ms / after (ms) | ${fixed(median(renders.map((r) => r.startup.style)))} / ${fixed(median(renders.map((r) => r.steady.style)))} |`,
    `| Layout, first ${startupMs} ms / after (ms) | ${fixed(median(renders.map((r) => r.startup.layout)))} / ${fixed(median(renders.map((r) => r.steady.layout)))} |`,
    `| Paint, first ${startupMs} ms / after (ms) | ${fixed(median(renders.map((r) => r.startup.paint)))} / ${fixed(median(renders.map((r) => r.steady.paint)))} |`,
    `| GC, whole run (ms) | ${fixed(median(renders.map((r) => r.startup.gc + r.steady.gc)))} |`,
    "",
  );

  const forced = renders.flatMap((r) => [
    ...r.startup.forced,
    ...r.steady.forced,
  ]);
  if (forced.length > 0) {
    lines.push(
      "Forced style and layout inside JavaScript, per run:",
      "",
      "| ms | Count | Where |",
      "| --- | --- | --- |",
    );
    const byPlace = new Map<string, { ms: number; count: number }>();
    for (const item of forced) {
      const key = `${item.name} at ${item.at}`;
      const entry = byPlace.get(key) ?? { ms: 0, count: 0 };
      entry.ms += item.ms;
      entry.count += 1;
      byPlace.set(key, entry);
    }
    for (const [key, entry] of [...byPlace]
      .sort((a, b) => b[1].ms - a[1].ms)
      .slice(0, 10)) {
      lines.push(
        `| ${fixed(entry.ms / runs.length)} | ${(entry.count / runs.length).toFixed(0)} | ${key} |`,
      );
    }
    lines.push("");
  }

  lines.push(
    "Compositor checks on animations, per run (a failed check runs the animation on the main thread):",
    "",
    "| Count | Result |",
    "| --- | --- |",
  );
  const checks = new Map<string, number>();
  for (const render of renders) {
    for (const part of [render.startup, render.steady]) {
      for (const [key, count] of part.compositing)
        checks.set(key, (checks.get(key) ?? 0) + count);
    }
  }
  for (const [key, count] of [...checks].sort((a, b) => b[1] - a[1])) {
    lines.push(`| ${(count / renders.length).toFixed(0)} | ${key} |`);
  }
  lines.push("");

  lines.push(
    `Main-thread trace events after the first ${startupMs} ms, per second:`,
    "",
    "| ms | Count | Event |",
    "| --- | --- | --- |",
  );
  const steadyEvents = new Map<string, { ms: number; count: number }>();
  for (const render of renders) {
    for (const [name, entry] of render.steady.events) {
      const total = steadyEvents.get(name) ?? { ms: 0, count: 0 };
      total.ms += entry.ms;
      total.count += entry.count;
      steadyEvents.set(name, total);
    }
  }
  const perSecond = renders.length * steadySeconds;
  for (const [name, entry] of [...steadyEvents]
    .sort((a, b) => b[1].ms - a[1].ms)
    .slice(0, 20)) {
    lines.push(
      `| ${fixed(entry.ms / perSecond)} | ${(entry.count / perSecond).toFixed(1)} | ${name} |`,
    );
  }
  lines.push("");

  const table = (title: string, entries: Array<readonly [string, number]>) => {
    lines.push(title, "", "| ms per run | Where |", "| --- | --- |");
    for (const [key, ms] of entries) lines.push(`| ${fixed(ms)} | ${key} |`);
    lines.push("");
  };

  table(
    "Self time by owner, synchronous mount:",
    tally(ownerTimes(mount), runs.length, 12),
  );
  table(
    "Self time by function, synchronous mount:",
    tally(
      mount.filter((s) => s.stack[0]).map((s) => [describe(s.stack[0]!), s.ms]),
      runs.length,
      20,
    ),
  );
  table(
    "Self time by function, unmount:",
    tally(
      unmount
        .filter((s) => s.stack[0])
        .map((s) => [describe(s.stack[0]!), s.ms]),
      runs.length,
      15,
    ),
  );
  table(
    `Self time by owner, first ${startupMs} ms:`,
    tally(ownerTimes(startup), runs.length, 12),
  );
  table(
    "Self time by owner, whole run:",
    tally(ownerTimes(whole), runs.length, 12),
  );
  table(
    "Self time by function, whole run:",
    tally(
      whole
        .filter((s) => s.stack[0] && !vmBuckets.has(s.stack[0].owner))
        .map((s) => [describe(s.stack[0]!), s.ms]),
      runs.length,
      25,
    ),
  );
  table(
    "Native calls by the JavaScript that made them, whole run:",
    tally(
      whole.flatMap((s) => {
        const [top, ...callers] = s.stack;
        if (top?.owner !== "(native)") return [];
        const caller = callers.find((frame) => !frame.owner.startsWith("("));
        return [
          [
            `${top.name} from ${caller ? describe(caller) : "(no caller)"}`,
            s.ms,
          ] as [string, number],
        ];
      }),
      runs.length,
      15,
    ),
  );
  table(
    "Time inside each binding's functions, callees included, whole run:",
    tally(
      whole.flatMap((s) => {
        const seen = new Set<string>();
        for (const frame of s.stack)
          if (bindings.has(frame.owner)) seen.add(describe(frame));
        return [...seen].map((key) => [key, s.ms] as [string, number]);
      }),
      runs.length,
      25,
    ),
  );
  return lines.join("\n");
}

// ---------------------------------------------------------------- main

/** Runs the bench under a trace and saves the trace and the table rows in `out`. */
async function record(out: string, count: number, runs: number): Promise<void> {
  const preview = startPreview();
  try {
    await waitForServer(`${origin}${pageUrl("compare")}`);
    const browser = await chromium.launch();
    const page = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    await page.goto(`${origin}${pageUrl("compare")}`);
    // Warms the JIT and loads motion/react before the trace starts.
    await runBench(page, count, 1);
    await browser.startTracing(page, { categories });
    const rows = await runBench(page, count, runs);
    writeFileSync(join(out, "trace.json"), await browser.stopTracing());
    writeFileSync(
      join(out, "rows.json"),
      JSON.stringify({ count, runs, rows }),
    );
    await browser.close();
  } finally {
    preview.kill();
  }
}

/** Reads a recorded run from `out` and writes `summary.md` beside it. */
function analyse(out: string): string {
  const { count, runs, rows } = JSON.parse(
    readFileSync(join(out, "rows.json"), "utf8"),
  ) as {
    count: number;
    runs: number;
    rows: Row[];
  };
  const tracePath = join(out, "trace.json");
  const events: TraceEvent[] = JSON.parse(
    readFileSync(tracePath, "utf8"),
  ).traceEvents;
  const thread = mainThread(events);
  const resolve = frameResolver(join(site, "dist"));
  const all = samples(events, thread, resolve);
  const report = [
    `# Bench profile: ${count} elements, ${runs} runs`,
    "",
    `Each library ran ${runs} times, alternating which went first. Load ${tracePath} in the DevTools Performance panel to see the runs on the Timings track.`,
    "",
  ];
  for (const library of ["solid-motion", "motion/react"]) {
    const own = windows(events).filter((run) => run.library === library);
    const renders = own.map((run) => ({
      startup: rendering(
        events,
        thread,
        run.start,
        run.start + startupMs * 1000,
        all,
      ),
      steady: rendering(
        events,
        thread,
        run.start + startupMs * 1000,
        run.end,
        all,
      ),
    }));
    report.push(
      section(
        library,
        rows.filter((row) => row.library === library),
        own,
        all,
        renders,
      ),
    );
  }
  const summary = report.join("\n");
  writeFileSync(join(out, "summary.md"), summary);
  return summary;
}

const { values } = parseArgs({
  options: {
    count: { type: "string", default: "500" },
    runs: { type: "string", default: "4" },
    out: { type: "string", default: join(site, "perf-results") },
    // Re-analyses a recorded folder against the current build's source maps.
    from: { type: "string" },
  },
});
let out = values.from;
if (!out) {
  const count = Number(values.count);
  out = join(
    values.out!,
    `${new Date().toISOString().replace(/[:.]/g, "-")}-${count}`,
  );
  mkdirSync(out, { recursive: true });
  await record(out, count, Number(values.runs));
}
console.log(analyse(out));
console.log(`\nWrote ${join(out, "summary.md")}`);
