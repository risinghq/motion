# Profiling

`bun run perf` runs the benchmark from
[Compare with motion/react](../docs/compare.md) in Chromium under a trace, and
reports where each library spends the main thread: its own functions, the
libraries it calls, and the browser's style, layout and paint work.

## Run it

```sh
bun run perf                 # 500 elements, 4 runs per library
bun run perf --count 2000    # more elements
bun run perf --runs 8        # more runs, steadier medians
```

The script builds the site with `vite build --mode perf`, which adds source
maps, and serves it with `vite preview` on port 4391. Playwright's Chromium
opens the compare page, runs the benchmark once untraced to warm the JIT and
load `motion/react`, then runs it again `--runs` times under a trace. The
libraries alternate going first.

Each run writes a folder under `site/perf-results/`, named after the time and
the element count:

- `summary.md`: the tables described below, one section per library.
- `rows.json`: the benchmark's own results table for each run.
- `trace.json`: the trace. Load it in the DevTools Performance panel. The
  `bench <library> mount`, `run` and `unmount` measures appear on the Timings
  track.

`--out DIR` picks the folder. `--from DIR` reads a saved folder and writes its
`summary.md` again without running the browser. Use it after a change to the
report:

```sh
cd site && node perf/profile.ts --from perf-results/<folder>
```

## Read the summary

The script cuts each run into three windows, using the page's measures:

- **mount**: the synchronous render, from the start of the mount to the return
  of `render`.
- **run**: from the start of the mount to the start of the unmount. Its first
  500 ms is "startup", where each library creates and starts its animations. The
  rest is "after that", the steady state.
- **unmount**: disposing the components and emptying the stage.

A trace event that crosses the edge of a window counts only its part inside that
window.

### Metrics

The first rows are the benchmark page's own numbers: mount, frames per second,
95th percentile and longest frame, unmount. Below them come the trace's numbers
for each window. "Main thread busy" is the time inside tasks. "JavaScript" is
the time the CPU profile spent in script, excluding the engine's idle, program
and garbage collector time. Style, layout and paint come from Blink's own
events.

When "after that" shows almost no JavaScript, as both libraries do with this
benchmark, the steady state is the browser animating the elements. The remaining
frame time is style and paint, and the library has no code to make faster there.

### Forced style and layout

These are style and layout passes that ran inside JavaScript: code that read the
layout after changing the page. Each row names the function the CPU profile was
in at the time, through the source map. A forced layout during mount is expected
from `layout` measuring; one during the steady state is a bug.

### Compositor checks

Blink checks each Web Animations API animation and runs it on the compositor
thread if it can. A failed check runs it on the main thread, and the reasons
follow the `compositeFailed` bits that DevTools decodes.

In headless Chromium both libraries fail the same checks for every element, so
this benchmark animates on the main thread for both. A desktop Chrome with GPU
compositing may pass them. Compare the two libraries' rows, not the absolute
count.

### Trace events per second

These are the steady state's main-thread events, sorted by time per second. This
table shows where frame time goes when JavaScript is near zero.

### Self time

The trace carries V8's CPU profile. Each sample's top frame is mapped through
the source maps to a function, file and line. The tables group the samples three
ways:

- by function, for the synchronous mount, the unmount and the whole run;
- by owner, the package or folder that holds the function: `solid-js`,
  `motion-dom`, `react-dom`, this repository's `src/`;
- by binding, which counts the time inside `solid-motion`'s and
  `framer-motion`'s own functions, callees included. `framer-motion` is the
  package behind `motion/react`.

"Native calls by the JavaScript that made them" pairs each sample in a browser
API, such as `clearTimeout` or `Element.animate`, with the nearest JavaScript
caller.

## What it found

At 500 and 2000 elements, mount time, per-frame JavaScript, the DOM and the
animations created are the same for both libraries. Frame rates overlap from run
to run. The steady state is the browser's style and paint work.

solid-motion's unmount is slower: about 25 ms against 10 ms for 2000 elements on
the untraced page. solid-motion stops each element's animations when the element
is removed. Stopping a transform animation reads its current value, writes it to
`style.transform` and cancels the Web Animations API animation. `motion/react`
does not stop them on unmount and leaves the cancelled elements to the garbage
collector. Skipping the stop would keep main-thread animations with
`repeat: Infinity` ticking after their element is gone, so solid-motion keeps
it.

## Limits

- Tracing adds overhead. The `disabled-by-default-devtools.timeline.stack`
  category records a stack trace on every timer call, which made `clearTimeout`
  look 30 times slower than it is, so the script leaves it out and locates
  forced layouts from the CPU profile instead. Check a finding against the
  untraced numbers on the compare page before you act on it.
- Headless Chromium has no GPU, so the compositor result differs from a desktop
  browser.
- The medians come from a few runs. Raise `--runs` before you trust a difference
  of a few percent.

## Vite and Rolldown

Vite has no profiler for code that runs in the browser. `vite --profile`
profiles Vite's own Node process during dev or build. The tool therefore uses
Chromium's tracing and CPU profiler, and Vite contributes the source maps. In
`perf` mode, `site/vite.config.ts` sets `build.sourcemap`, so function names and
lines in the report point at the original files under `src/` and
`node_modules/`.

For bundle size rather than run time, Rolldown's `bundleAnalyzerPlugin` from
`rolldown/experimental` reports what each module adds to the bundle.
