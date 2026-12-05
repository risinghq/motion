import { arc, motion } from "@risinghq/solid-motion";
import { createMemo } from "solid-js";

import { defineDemo, type DemoProps } from "../playground/demo";
import {
  literal,
  openTag,
  raw,
  withImport,
  type Library,
} from "../playground/format";
import { arcOptions, pathDefaults, rise, type PathParams } from "./path.config";

function Path(props: DemoProps<PathParams>) {
  const path = createMemo(() => arc(arcOptions(props.p)));
  return (
    <div class="runway">
      <motion.div
        class="box small"
        data-probe
        initial={{ x: 0, y: 0 }}
        animate={{ x: props.p.distance, y: -rise }}
        transition={{
          duration: props.p.duration,
          ease: "easeInOut",
          path: path(),
        }}
      />
    </div>
  );
}

function code(library: Library, p: PathParams): string {
  const tag = openTag(
    "motion.div",
    {
      initial: { x: 0, y: 0 },
      animate: { x: p.distance, y: -rise },
      transition: {
        duration: p.duration,
        ease: "easeInOut",
        path: raw("path"),
      },
    },
    { selfClose: true },
  );
  const create = `const path = arc(${literal(arcOptions(p))});`;
  // A React component body runs on every render; a Solid one runs once.
  const body =
    library === "react"
      ? `// Create it once so it can keep its state between renders.\n${create}`
      : create;
  return withImport(library, ["arc", "motion"], `${body}\n\n${tag}`);
}

export default defineDemo<PathParams>({
  id: "path",
  title: "Curved path",
  hint: "`path: arc()` bends the move from one point to the next instead of drawing a straight line.",
  defaults: pathDefaults,
  controls: [
    {
      key: "distance",
      label: "Distance",
      kind: "range",
      min: 80,
      max: 220,
      step: 10,
      unit: "px",
    },
    {
      key: "strength",
      label: "Strength",
      kind: "range",
      min: 0,
      max: 1.5,
      step: 0.1,
    },
    {
      key: "direction",
      label: "Direction",
      kind: "select",
      options: ["auto", "cw", "ccw"],
    },
    { key: "rotate", label: "Follow tangent", kind: "toggle" },
    {
      key: "duration",
      label: "Duration",
      kind: "range",
      min: 0.2,
      max: 3,
      step: 0.1,
      unit: "s",
    },
  ],
  Solid: Path,
  React: () => import("./path.react"),
  code: { solid: (p) => code("solid", p), react: (p) => code("react", p) },
});
