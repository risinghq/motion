/** @jsxImportSource react */
import { MotionConfig, motion } from "motion/react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";

import { range, workload } from "./bench.config";

function Dots({ count }: { count: number }) {
  return range(count).map((index) => (
    <motion.div
      key={index}
      className="bench-dot"
      animate={workload.animate}
      transition={workload.transition(index)}
    />
  ));
}

/** Renders `count` animated elements into `element` before it returns. */
export function mount(element: HTMLElement, count: number): () => void {
  const root = createRoot(element);
  flushSync(() =>
    root.render(
      <MotionConfig reducedMotion="never">
        <Dots count={count} />
      </MotionConfig>,
    ),
  );
  return () => root.unmount();
}
