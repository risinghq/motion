import { createAnimate } from "@risinghq/solid-motion";
import { onSettled } from "solid-js";

import { defineDemo, type DemoProps } from "../playground/demo";
import { literal, withImport, type Library } from "../playground/format";
import { eases } from "../playground/params";
import {
  overlapDefaults,
  steps,
  type OverlapParams,
} from "./sequence-at.config";

function Overlap(props: DemoProps<OverlapParams>) {
  const { p } = props;
  const [scope, animate] = createAnimate();
  onSettled(() => {
    void animate(steps(p));
  });
  return (
    <div class="dots" ref={scope}>
      <span class="dot a" data-probe />
      <span class="dot b" data-probe />
      <span class="dot c" data-probe />
    </div>
  );
}

function code(library: Library, p: OverlapParams): string {
  const lines = steps(p)
    .map(
      ([dot, target, options]) =>
        `[${literal(dot)}, ${literal(target)}, ${literal(options)}],`,
    )
    .join("\n");
  if (library === "solid") {
    return withImport(
      library,
      ["createAnimate"],
      `const [scope, animate] = createAnimate();\n\nonSettled(() => animate([\n${lines.replace(/^/gm, "  ")}\n]));\n\n<div ref={scope}>…</div>`,
    );
  }
  return withImport(
    library,
    ["useAnimate"],
    `const [scope, animate] = useAnimate();\n\nuseEffect(() => {\n  animate([\n${lines.replace(/^/gm, "    ")}\n  ]);\n}, []);\n\n<div ref={scope}>…</div>`,
  );
}

export default defineDemo<OverlapParams>({
  id: "sequence-at",
  title: "Overlapping steps",
  hint: "A third item on each step sets `at`. A negative offset starts the step before the last one ends.",
  defaults: overlapDefaults,
  controls: [
    {
      key: "overlap",
      label: "Overlap",
      kind: "range",
      min: 0,
      max: 0.45,
      step: 0.05,
      unit: "s",
    },
    {
      key: "duration",
      label: "Step duration",
      kind: "range",
      min: 0.1,
      max: 1.5,
      step: 0.05,
      unit: "s",
    },
    { key: "ease", label: "Easing", kind: "select", options: eases },
    {
      key: "distance",
      label: "Distance",
      kind: "range",
      min: 20,
      max: 160,
      step: 10,
      unit: "px",
    },
  ],
  Solid: Overlap,
  React: () => import("./sequence-at.react"),
  code: { solid: (p) => code("solid", p), react: (p) => code("react", p) },
});
