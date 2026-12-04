import { AnimatePresenceList, motion } from "@risinghq/solid-motion";
import { createSignal, For, Show } from "solid-js";

import "./filter-grid.css";

const filters = ["All", "Fruit", "Sea", "Sky"];
const pictures = [
  { label: "🍋", kind: "Fruit" },
  { label: "🐙", kind: "Sea" },
  { label: "🌙", kind: "Sky" },
  { label: "🍒", kind: "Fruit" },
  { label: "⛅", kind: "Sky" },
  { label: "🐠", kind: "Sea" },
  { label: "🥝", kind: "Fruit" },
  { label: "🐚", kind: "Sea" },
  { label: "🪐", kind: "Sky" },
];

const spring = { type: "spring", duration: 0.45, bounce: 0.15 } as const;

export default function FilterGrid() {
  const [filter, setFilter] = createSignal("All");
  const shown = () =>
    pictures.filter(({ kind }) => filter() === "All" || filter() === kind);

  return (
    <div class="gallery">
      <div class="gallery-filters">
        <For each={filters}>
          {(name) => (
            <button
              type="button"
              aria-pressed={filter() === name ? "true" : "false"}
              onClick={() => setFilter(name)}
            >
              <Show when={filter() === name}>
                <motion.span
                  class="gallery-pill"
                  layoutId="pill"
                  style={{ "border-radius": "20px" }}
                  transition={spring}
                />
              </Show>
              <span>{name}</span>
            </button>
          )}
        </For>
      </div>
      <ul class="gallery-grid">
        <AnimatePresenceList
          each={shown()}
          getKey={(picture) => picture.label}
          mode="popLayout"
          initial={false}
        >
          {(picture) => (
            <motion.li
              layout
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={spring}
            >
              {picture().label}
            </motion.li>
          )}
        </AnimatePresenceList>
      </ul>
    </div>
  );
}
