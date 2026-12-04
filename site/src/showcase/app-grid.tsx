import {
  createMotionValue,
  createTransform,
  motion,
} from "@risinghq/solid-motion";
import { For } from "solid-js";

import "./app-grid.css";

const spacing = 76;
const rings = 3;

/** The icons of a honeycomb, as offsets from its centre. */
const icons = Array.from({ length: rings * 2 + 1 }, (_, row) => row - rings)
  .flatMap((row) => {
    const count = rings * 2 + 1 - Math.abs(row);
    return Array.from({ length: count }, (_, column) => ({
      left: (column - (count - 1) / 2) * spacing,
      top: row * spacing * 0.87,
    }));
  })
  .map((place, index) => ({ ...place, hue: (index * 47) % 360 }));

const reach = spacing * 1.5;

export default function AppGrid() {
  const x = createMotionValue(0);
  const y = createMotionValue(0);

  return (
    <div class="watch">
      <motion.div
        class="watch-apps"
        drag
        dragConstraints={{
          left: -reach,
          right: reach,
          top: -reach,
          bottom: reach,
        }}
        dragTransition={{ timeConstant: 200 }}
        style={{ x, y }}
      >
        <For each={icons}>
          {({ left, top, hue }) => {
            const distance = createTransform(() =>
              Math.hypot(left + x.get(), top + y.get()),
            );
            const scale = createTransform(distance, [60, 190], [1, 0.2]);

            return (
              <motion.span
                class="watch-app"
                style={{
                  scale,
                  left: `${left}px`,
                  top: `${top}px`,
                  background: `oklch(0.7 0.16 ${hue})`,
                }}
              />
            );
          }}
        </For>
      </motion.div>
    </div>
  );
}
