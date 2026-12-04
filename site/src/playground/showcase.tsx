import { MotionConfig } from "@risinghq/solid-motion";
import { createSignal, For, Show, type Component } from "solid-js";

import { Code } from "./code";

interface Source {
  name: string;
  lang: string;
  code: string;
}

/** Runs an example with a Replay button, and shows its files in tabs. */
export function framed(
  name: string,
  Example: Component,
  sources: Source[],
): Component {
  return () => {
    const [run, setRun] = createSignal(1);
    const [open, setOpen] = createSignal(sources[0]!);

    return (
      <MotionConfig reducedMotion="user">
        <section class="demo showcase" data-showcase={name} aria-label={name}>
          <div class="showcase-stage">
            <Show when={[run()] as const} keyed>
              {([count]) => (
                <div class="stage" data-run={count}>
                  <Example />
                </div>
              )}
            </Show>
            <button
              type="button"
              class="button small replay"
              onClick={() => setRun((count) => count + 1)}
            >
              Reset
            </button>
          </div>
          <div class="code-panel">
            <div class="tabs" role="tablist">
              <For each={sources}>
                {(source) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={open() === source ? "true" : "false"}
                    onClick={() => setOpen(source)}
                  >
                    {source.name}
                  </button>
                )}
              </For>
            </div>
            <Code code={open().code.trim()} lang={open().lang} />
          </div>
        </section>
      </MotionConfig>
    );
  };
}
