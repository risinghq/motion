import { MotionConfig, motion } from "@risinghq/solid-motion";
import { render } from "@solidjs/web";
import { createSignal, flush, For, Show } from "solid-js";

import {
  counts,
  range,
  sampleFrames,
  workload,
  type Frames,
} from "./bench.config";

type Library = "solid-motion" | "motion/react";
type Result = Frames & { library: Library; mount: number; unmount: number };

const sampleMs = 2000;
const restMs = 400;

/** Renders `count` animated elements into `element` before it returns. */
function mountSolid(element: HTMLElement, count: number): () => void {
  const dispose = render(
    () => (
      <MotionConfig reducedMotion="never">
        <For each={range(count)}>
          {(index) => (
            <motion.div
              class="bench-dot"
              animate={workload.animate}
              transition={workload.transition(index)}
            />
          )}
        </For>
      </MotionConfig>
    ),
    element,
  );
  flush();
  return dispose;
}

const wait = (ms: number) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

async function measure(
  library: Library,
  host: HTMLElement,
  count: number,
  mount: (element: HTMLElement, count: number) => () => void,
): Promise<Result> {
  const start = performance.now();
  const unmount = mount(host, count);
  const mountEnd = performance.now();
  const frames = await sampleFrames(sampleMs);
  const unmountStart = performance.now();
  unmount();
  host.replaceChildren();
  const unmountEnd = performance.now();
  // The DevTools Performance panel and `bun run perf` slice a trace by these.
  performance.measure(`bench ${library} mount`, { start, end: mountEnd });
  performance.measure(`bench ${library} run`, { start, end: unmountStart });
  performance.measure(`bench ${library} unmount`, {
    start: unmountStart,
    end: unmountEnd,
  });
  await wait(restMs);
  return {
    library,
    mount: mountEnd - start,
    unmount: unmountEnd - unmountStart,
    ...frames,
  };
}

const ms = (value: number) => `${value.toFixed(1)} ms`;

/**
 * Mounts the same animated elements in each library in turn, never both at
 * once, and reports the mount time and the frame times while they run.
 */
export default function Bench() {
  const [count, setCount] = createSignal<number>(500);
  const [running, setRunning] = createSignal(false);
  const [results, setResults] = createSignal<Result[]>([]);
  let host: HTMLDivElement | undefined;
  let runs = 0;

  const run = async () => {
    if (!host || running()) return;
    setRunning(true);
    setResults([]);
    try {
      // Loaded first, so the download is not part of the measurement.
      const react = await import("./bench.react");
      await wait(restMs);
      const sides = [
        ["solid-motion", mountSolid],
        ["motion/react", react.mount],
      ] as const;
      // The second library runs with a warmer JIT and the first one's garbage,
      // so the order alternates between runs.
      const [first, second] = runs++ % 2 === 0 ? sides : [sides[1], sides[0]];
      const firstResult = await measure(first[0], host, count(), first[1]);
      setResults([firstResult]);
      const secondResult = await measure(second[0], host, count(), second[1]);
      setResults([firstResult, secondResult]);
    } finally {
      setRunning(false);
    }
  };

  return (
    <section class="demo bench" data-demo="bench" aria-label="Benchmark">
      <header class="demo-head">
        <div>
          <h3>Many elements at once</h3>
          <p>
            Mounts the elements in one library, records the frames for two
            seconds, removes them, then does the same in the other.
          </p>
        </div>
        <div class="demo-actions">
          <label class="field">
            Elements
            <select
              id="bench-count"
              disabled={running()}
              onChange={(event) => setCount(Number(event.currentTarget.value))}
            >
              <For each={counts}>
                {(value) => (
                  <option value={value} selected={value === count()}>
                    {value}
                  </option>
                )}
              </For>
            </select>
          </label>
          <button
            type="button"
            class="button"
            disabled={running()}
            onClick={() => void run()}
          >
            {running() ? "Running…" : "Run"}
          </button>
        </div>
      </header>
      <div
        class="stage bench-stage"
        ref={(element) => {
          host = element;
        }}
      />
      <table class="bench-results">
        <thead>
          <tr>
            <th scope="col">Library</th>
            <th scope="col">Mount</th>
            <th scope="col">Frames per second</th>
            <th scope="col">95th percentile frame</th>
            <th scope="col">Longest frame</th>
            <th scope="col">Unmount</th>
          </tr>
        </thead>
        <tbody>
          <Show
            when={results().length > 0}
            fallback={
              <tr>
                <td colspan={6}>
                  {running() ? "Measuring…" : "Press Run to measure."}
                </td>
              </tr>
            }
          >
            <For each={results()}>
              {(result) => (
                <tr data-library={result.library}>
                  <th scope="row">{result.library}</th>
                  <td data-metric="mount">{ms(result.mount)}</td>
                  <td data-metric="fps">{result.fps.toFixed(0)}</td>
                  <td data-metric="p95">{ms(result.p95)}</td>
                  <td data-metric="longest">{ms(result.longest)}</td>
                  <td data-metric="unmount">{ms(result.unmount)}</td>
                </tr>
              )}
            </For>
          </Show>
        </tbody>
      </table>
    </section>
  );
}
