import { AnimatePresence, motion } from "@risinghq/solid-motion";
import { createSignal, For, Show } from "solid-js";

import { defineDemo, type DemoProps } from "../playground/demo";
import { openTag, raw, withImport, type Library } from "../playground/format";
import { transitionControls, transitionOf } from "../playground/params";
import { cards, cardsDefaults, fade, type CardsParams } from "./cards.config";

function Cards(props: DemoProps<CardsParams>) {
  const [open, setOpen] = createSignal<string>();
  const transition = transitionOf(props.p);
  const opened = () => cards.find((card) => card.id === open());
  return (
    <div class="cards" data-origin>
      <For each={cards}>
        {(card) => (
          <Show when={open() !== card.id} fallback={<div class="card-slot" />}>
            <motion.button
              type="button"
              class="card"
              style={{ "--hue": card.hue }}
              layoutId={`card-${card.id}`}
              transition={transition}
              onClick={() => setOpen(card.id)}
            >
              <span class="card-art" />
              <span class="card-title">{card.title}</span>
            </motion.button>
          </Show>
        )}
      </For>
      <AnimatePresence when={props.p.backdrop && open()}>
        {() => (
          <motion.div
            class="backdrop"
            {...fade}
            onClick={() => setOpen(undefined)}
          />
        )}
      </AnimatePresence>
      <Show when={opened()}>
        {(card) => (
          <motion.div
            class="card open"
            data-probe
            style={{ "--hue": card().hue }}
            layoutId={`card-${card().id}`}
            transition={transition}
          >
            <span class="card-art" />
            <span class="card-title">{card().title}</span>
            <p>{card().body}</p>
            <button
              type="button"
              class="button small"
              onClick={() => setOpen(undefined)}
            >
              Close
            </button>
          </motion.div>
        )}
      </Show>
    </div>
  );
}

function code(library: Library, p: CardsParams): string {
  const solid = library === "solid";
  const [item, close] = solid ? ["card()", "close"] : ["opened", "close"];
  const card = openTag(
    "motion.button",
    {
      key: solid ? undefined : raw("card.id"),
      layoutId: raw("`card-${card.id}`"),
      transition: transitionOf(p),
      onClick: raw("() => setOpen(card.id)"),
    },
    { indent: solid ? 3 : 2 },
  );
  const view = openTag(
    "motion.div",
    {
      layoutId: raw(`\`card-\${${item}.id}\``),
      transition: transitionOf(p),
    },
    { indent: solid ? 2 : 1 },
  );
  const backdrop = `<motion.div ${solid ? "class" : "className"}="backdrop" {...fade} onClick={${close}} />`;
  const presence = solid
    ? `<AnimatePresence when={open()}>\n  {() => ${backdrop}}\n</AnimatePresence>\n`
    : `<AnimatePresence>\n  {open && ${backdrop}}\n</AnimatePresence>\n`;
  const grid = solid
    ? `<For each={cards}>\n  {(card) => (\n    <Show when={open() !== card.id} fallback={<div class="card-slot" />}>\n      ${card}\n        {card.title}\n      </motion.button>\n    </Show>\n  )}\n</For>\n`
    : `{cards.map((card) =>\n  open === card.id ? (\n    <div key={card.id} className="card-slot" />\n  ) : (\n    ${card}\n      {card.title}\n    </motion.button>\n  ),\n)}\n`;
  const detail = solid
    ? `<Show when={opened()}>\n  {(card) => (\n    ${view}\n      {card().body}\n    </motion.div>\n  )}\n</Show>`
    : `{opened && (\n  ${view}\n    {opened.body}\n  </motion.div>\n)}`;
  return withImport(
    library,
    ["AnimatePresence", "motion"],
    grid + (p.backdrop ? presence : "") + detail,
  );
}

export default defineDemo<CardsParams>({
  id: "cards",
  title: "Expanding cards",
  hint: "Click a card. The open view shares its `layoutId`, so it grows out of the card, and the backdrop fades in through `AnimatePresence`.",
  defaults: cardsDefaults,
  height: 280,
  controls: [
    { key: "backdrop", label: "Backdrop", kind: "toggle" },
    ...transitionControls<CardsParams>({ delay: false }),
  ],
  Solid: Cards,
  React: () => import("./cards.react"),
  code: { solid: (p) => code("solid", p), react: (p) => code("react", p) },
});
