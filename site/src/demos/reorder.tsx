import { Reorder } from "@risinghq/solid-motion";
import { createSignal, For } from "solid-js";

import { defineDemo, type DemoProps } from "../playground/demo";
import { openTag, raw, withImport, type Library } from "../playground/format";
import { transitionControls, transitionOf } from "../playground/params";
import { reorderDefaults, tasks, type ReorderParams } from "./reorder.config";

function List(props: DemoProps<ReorderParams>) {
  const [items, setItems] = createSignal(tasks);
  const transition = transitionOf(props.p);
  return (
    <Reorder.Group
      class="rows reorder"
      data-origin
      axis="y"
      values={items()}
      onReorder={setItems}
    >
      <For each={items()}>
        {(item) => (
          <Reorder.Item
            class="row"
            data-probe
            data-item={item}
            value={item}
            transition={transition}
          >
            <span class="grip" aria-hidden="true">
              ⋮⋮
            </span>
            {item}
          </Reorder.Item>
        )}
      </For>
    </Reorder.Group>
  );
}

function code(library: Library, p: ReorderParams): string {
  const solid = library === "solid";
  const group = openTag("Reorder.Group", {
    axis: "y",
    values: raw(solid ? "items()" : "items"),
    onReorder: raw("setItems"),
  });
  const item = openTag(
    "Reorder.Item",
    {
      key: solid ? undefined : raw("item"),
      value: raw("item"),
      transition: transitionOf(p),
    },
    { indent: 2 },
  );
  const body = solid
    ? `${group}\n  <For each={items()}>\n    {(item) => (\n      ${item.replaceAll("\n", "\n    ")}\n        {item}\n      </Reorder.Item>\n    )}\n  </For>\n</Reorder.Group>`
    : `${group}\n  {items.map((item) => (\n    ${item.replaceAll("\n", "\n  ")}\n      {item}\n    </Reorder.Item>\n  ))}\n</Reorder.Group>`;
  return withImport(library, ["Reorder"], body);
}

export default defineDemo<ReorderParams>({
  id: "reorder",
  title: "Drag to reorder",
  hint: "Drag a row past its neighbour. The list reorders and the other rows slide into the gap.",
  defaults: reorderDefaults,
  height: 220,
  controls: transitionControls<ReorderParams>({ delay: false }),
  Solid: List,
  React: () => import("./reorder.react"),
  code: { solid: (p) => code("solid", p), react: (p) => code("react", p) },
});
