/** @jsxImportSource react */
import { Reorder } from "motion/react";
import { useState } from "react";

import { transitionOf } from "../playground/params";
import { tasks, type ReorderParams } from "./reorder.config";

export default function List({ p }: { p: ReorderParams }) {
  const [items, setItems] = useState(tasks);
  return (
    <Reorder.Group
      className="rows reorder"
      data-origin
      axis="y"
      values={items}
      onReorder={setItems}
    >
      {items.map((item) => (
        <Reorder.Item
          key={item}
          className="row"
          data-probe
          data-item={item}
          value={item}
          transition={transitionOf(p)}
        >
          <span className="grip" aria-hidden="true">
            ⋮⋮
          </span>
          {item}
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}
