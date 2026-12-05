import { createAnimate } from "@risinghq/solid-motion";
import { createSignal, onSettled } from "solid-js";

import { defineDemo, type DemoProps } from "../playground/demo";
import { literal, raw, withImport, type Library } from "../playground/format";
import { transitionControls, transitionOf } from "../playground/params";
import { valueDefaults, type ValueParams } from "./animate-value.config";

function Value(props: DemoProps<ValueParams>) {
  const [, animate] = createAnimate();
  const [value, setValue] = createSignal(0);
  onSettled(() => {
    void animate(0, props.p.to, {
      ...transitionOf(props.p),
      onUpdate: setValue,
    });
  });
  return (
    <div class="cluster">
      <output class="readout" data-probe>
        {Math.round(value())}
      </output>
      <div class="value-bar">
        <div
          style={{ transform: `scaleX(${Math.min(1, value() / props.p.to)})` }}
        />
      </div>
    </div>
  );
}

function code(library: Library, p: ValueParams): string {
  const options = literal(
    { ...transitionOf(p), onUpdate: raw("setValue") },
    library === "react" ? 1 : 0,
  );
  if (library === "solid") {
    return withImport(
      library,
      ["createAnimate"],
      `const [, animate] = createAnimate();\nconst [value, setValue] = createSignal(0);\n\nonSettled(() => animate(0, ${p.to}, ${options}));\n\n<output>{Math.round(value())}</output>`,
    );
  }
  return withImport(
    library,
    ["animate"],
    `const [value, setValue] = useState(0);\n\nuseEffect(() => {\n  const controls = animate(0, ${p.to}, ${options});\n  return () => controls.stop();\n}, []);\n\n<output>{Math.round(value)}</output>`,
  );
}

export default defineDemo<ValueParams>({
  id: "animate-value",
  title: "Animate a number",
  hint: "`animate(from, to, options)` drives a plain number and calls `onUpdate` on every frame.",
  defaults: valueDefaults,
  controls: [
    { key: "to", label: "To", kind: "range", min: 10, max: 500, step: 10 },
    ...transitionControls<ValueParams>({ delay: false }),
  ],
  Solid: Value,
  React: () => import("./animate-value.react"),
  code: { solid: (p) => code("solid", p), react: (p) => code("react", p) },
});
