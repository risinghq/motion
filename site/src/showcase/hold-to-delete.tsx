import { AnimatePresence, motion } from "@risinghq/solid-motion";
import { createSignal, Show } from "solid-js";

import "./hold-to-delete.css";

type State = "idle" | "holding" | "done";

const labels = {
  idle: "Hold to delete",
  holding: "Keep holding",
  done: "Deleted",
};

export default function HoldToDelete() {
  const [state, setState] = createSignal<State>("idle");
  const release = () =>
    setState((current) => (current === "holding" ? "idle" : current));

  return (
    <motion.button
      type="button"
      class="hold"
      layout
      style={{ "border-radius": "28px" }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", duration: 0.4, bounce: 0.2 }}
      onTapStart={() => setState(state() === "done" ? "idle" : "holding")}
      onTap={release}
      onTapCancel={release}
    >
      <motion.span
        class="hold-fill"
        initial={false}
        animate={{
          clipPath:
            state() === "idle" ? "inset(0% 100% 0% 0%)" : "inset(0% 0% 0% 0%)",
        }}
        transition={
          state() === "holding"
            ? { duration: 1.2, ease: "linear" }
            : { duration: 0.2 }
        }
        onAnimationComplete={() =>
          setState((current) => (current === "holding" ? "done" : current))
        }
      />
      <AnimatePresence when={state()} mode="popLayout" initial={false}>
        {(current) => (
          <motion.span
            class="hold-label"
            layout="position"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
          >
            <Show when={current === "done"}>
              <svg viewBox="0 0 20 20" aria-hidden="true">
                <motion.path
                  d="M4 10.5 8.5 15 16 6"
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ delay: 0.15, duration: 0.3 }}
                />
              </svg>
            </Show>
            {labels[current]}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
