import { createScroll, createTransform, motion } from "@risinghq/solid-motion";
import { createSignal, For } from "solid-js";

import "./scroll-words.css";

const words =
  "Scroll, and each word lights up as you reach it. Scroll back, and it fades again.".split(
    " ",
  );

export default function ScrollWords() {
  const [box, setBox] = createSignal<HTMLElement>();
  const { scrollYProgress } = createScroll({ container: box });

  return (
    <div ref={setBox} class="reader">
      <div class="reader-track">
        <p>
          <For each={words}>
            {(word, index) => {
              const start = index() / words.length;
              const opacity = createTransform(
                scrollYProgress,
                [start, start + 1 / words.length],
                [0.15, 1],
              );
              return <motion.span style={{ opacity }}>{word} </motion.span>;
            }}
          </For>
        </p>
      </div>
    </div>
  );
}
