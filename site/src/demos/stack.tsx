import { AnimatePresenceList, motion } from "@risinghq/solid-motion";
import { createSignal } from "solid-js";

import { defineDemo, type DemoProps } from "../playground/demo";
import { openTag, raw, withImport, type Library } from "../playground/format";
import { transitionControls, transitionOf } from "../playground/params";
import {
  dismissed,
  notices,
  placed,
  stackDefaults,
  type StackParams,
} from "./stack.config";

function Stack(props: DemoProps<StackParams>) {
  const [items, setItems] = createSignal(notices);
  const transition = transitionOf(props.p);
  const dismiss = () =>
    setItems((list) => (list.length > 1 ? list.slice(1) : notices));
  return (
    <div class="stack-demo">
      <ul class="stack">
        <AnimatePresenceList each={items()} getKey={(notice) => notice}>
          {(notice) => {
            // A leaving card keeps the depth it had, so only `exit` moves it.
            let last = 0;
            const depth = () => {
              const index = items().indexOf(notice());
              if (index >= 0) last = index;
              return last;
            };
            return (
              <motion.li
                class="notice"
                data-probe
                style={{ "z-index": notices.length - depth() }}
                initial={{ ...placed(depth() + 1, props.p), opacity: 0 }}
                animate={placed(depth(), props.p)}
                exit={dismissed}
                transition={transition}
              >
                {notice()}
              </motion.li>
            );
          }}
        </AnimatePresenceList>
      </ul>
      <button type="button" class="button small" onClick={dismiss}>
        Dismiss
      </button>
    </div>
  );
}

function code(library: Library, p: StackParams): string {
  const solid = library === "solid";
  const card = openTag(
    "motion.li",
    {
      key: solid ? undefined : raw("notice"),
      animate: raw(`{ y: depth * 12, scale: 1 - depth * ${p.shrink} }`),
      exit: dismissed,
      transition: transitionOf(p),
    },
    { indent: 2 },
  );
  const body = solid
    ? `<AnimatePresenceList each={items()} getKey={(notice) => notice}>\n  {(notice) => {\n    const depth = items().indexOf(notice());\n    return (\n      ${card.replaceAll("\n", "\n    ")}\n        {notice()}\n      </motion.li>\n    );\n  }}\n</AnimatePresenceList>`
    : `<AnimatePresence>\n  {items.map((notice, depth) => (\n    ${card.replaceAll("\n", "\n  ")}\n      {notice}\n    </motion.li>\n  ))}\n</AnimatePresence>`;
  return withImport(
    library,
    [solid ? "AnimatePresenceList" : "AnimatePresence", "motion"],
    body,
  );
}

export default defineDemo<StackParams>({
  id: "stack",
  title: "Notification stack",
  hint: "Dismiss the front card. It slides out through `exit` while the cards behind move up and grow to their new depth.",
  defaults: stackDefaults,
  height: 240,
  controls: [
    {
      key: "shrink",
      label: "Shrink per card",
      kind: "range",
      min: 0,
      max: 0.15,
      step: 0.01,
    },
    ...transitionControls<StackParams>({ delay: false }),
  ],
  Solid: Stack,
  React: () => import("./stack.react"),
  code: { solid: (p) => code("solid", p), react: (p) => code("react", p) },
});
