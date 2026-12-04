import { AnimatePresence, motion } from "@risinghq/solid-motion";
import { createSignal, For, Show } from "solid-js";

import "./resizing-panel.css";

const views = {
  options: {
    title: "Wallet",
    body: "",
    actions: [
      { label: "View recovery phrase", to: "phrase" },
      { label: "Remove wallet", to: "remove" },
    ],
  },
  phrase: {
    title: "Recovery phrase",
    body: "Write it down and keep it somewhere safe. It opens your wallet on any device, and nobody can restore it for you.",
    actions: [{ label: "Back", to: "options" }],
  },
  remove: {
    title: "Remove this wallet?",
    body: "You can add it again with its recovery phrase.",
    actions: [
      { label: "Cancel", to: "options" },
      { label: "Remove", to: "options" },
    ],
  },
} as const;

type View = keyof typeof views;

export default function ResizingPanel() {
  const [view, setView] = createSignal<View>("options");

  return (
    <motion.div
      class="panel"
      layout
      style={{ "border-radius": "24px" }}
      transition={{ type: "spring", duration: 0.45, bounce: 0.15 }}
    >
      <AnimatePresence when={view()} mode="popLayout" initial={false}>
        {(name) => (
          <motion.div
            class="panel-view"
            layout="position"
            initial={{ opacity: 0, filter: "blur(4px)" }}
            animate={{ opacity: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, filter: "blur(4px)" }}
            transition={{ duration: 0.25 }}
          >
            <strong>{views[name].title}</strong>
            <Show when={views[name].body}>
              <p>{views[name].body}</p>
            </Show>
            <For each={views[name].actions}>
              {(action) => (
                <button type="button" onClick={() => setView(action.to)}>
                  {action.label}
                </button>
              )}
            </For>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
