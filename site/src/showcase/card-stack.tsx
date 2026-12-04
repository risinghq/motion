import {
  createMotionValue,
  createTransform,
  motion,
} from "@risinghq/solid-motion";
import { createSignal, For } from "solid-js";

import "./card-stack.css";

const colors = ["#ff6b4a", "#f7b731", "#2fb67c", "#3d8bfd"];

/** How far a throw has to reach to send the card back. */
const throwDistance = 150;

export default function CardStack() {
  const [order, setOrder] = createSignal(colors);
  const sendToBack = (color: string) =>
    setOrder((list) => [...list.filter((other) => other !== color), color]);

  return (
    <ul class="deck">
      <For each={colors}>
        {(color) => {
          const depth = () => order().indexOf(color);
          const x = createMotionValue(0);
          const rotate = createTransform(x, [-200, 200], [-16, 16]);

          return (
            <motion.li
              class="deck-card"
              style={{ x, rotate, background: color, "z-index": -depth() }}
              animate={{ y: depth() * -16, scale: 1 - depth() * 0.06 }}
              transition={{ type: "spring", duration: 0.5, bounce: 0.2 }}
              drag={depth() === 0 ? "x" : false}
              dragSnapToOrigin
              whileDrag={{ cursor: "grabbing" }}
              onDragEnd={(_, info) => {
                const reach = info.offset.x + info.velocity.x * 0.2;
                if (Math.abs(reach) > throwDistance) sendToBack(color);
              }}
            />
          );
        }}
      </For>
    </ul>
  );
}
