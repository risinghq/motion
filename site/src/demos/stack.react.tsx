/** @jsxImportSource react */
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { transitionOf } from "../playground/params";
import { dismissed, notices, placed, type StackParams } from "./stack.config";

export default function Stack({ p }: { p: StackParams }) {
  const [items, setItems] = useState(notices);
  const dismiss = () =>
    setItems((list) => (list.length > 1 ? list.slice(1) : notices));
  return (
    <div className="stack-demo">
      <ul className="stack">
        <AnimatePresence>
          {items.map((notice, depth) => (
            <motion.li
              key={notice}
              className="notice"
              data-probe
              style={{ zIndex: notices.length - depth }}
              initial={{ ...placed(depth + 1, p), opacity: 0 }}
              animate={placed(depth, p)}
              exit={dismissed}
              transition={transitionOf(p)}
            >
              {notice}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      <button type="button" className="button small" onClick={dismiss}>
        Dismiss
      </button>
    </div>
  );
}
