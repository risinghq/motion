/** @jsxImportSource react */
import { AnimatePresence, motion } from "motion/react";
import { useState, type CSSProperties } from "react";

import { transitionOf } from "../playground/params";
import { cards, fade, type CardsParams } from "./cards.config";

const hue = (value: number) => ({ "--hue": value }) as CSSProperties;

export default function Cards({ p }: { p: CardsParams }) {
  const [open, setOpen] = useState<string>();
  const transition = transitionOf(p);
  const opened = cards.find((card) => card.id === open);
  return (
    <div className="cards" data-origin>
      {cards.map((card) =>
        open === card.id ? (
          <div key={card.id} className="card-slot" />
        ) : (
          <motion.button
            key={card.id}
            type="button"
            className="card"
            style={hue(card.hue)}
            layoutId={`card-${card.id}`}
            transition={transition}
            onClick={() => setOpen(card.id)}
          >
            <span className="card-art" />
            <span className="card-title">{card.title}</span>
          </motion.button>
        ),
      )}
      <AnimatePresence>
        {p.backdrop && open && (
          <motion.div
            className="backdrop"
            {...fade}
            onClick={() => setOpen(undefined)}
          />
        )}
      </AnimatePresence>
      {opened && (
        <motion.div
          className="card open"
          data-probe
          style={hue(opened.hue)}
          layoutId={`card-${opened.id}`}
          transition={transition}
        >
          <span className="card-art" />
          <span className="card-title">{opened.title}</span>
          <p>{opened.body}</p>
          <button
            type="button"
            className="button small"
            onClick={() => setOpen(undefined)}
          >
            Close
          </button>
        </motion.div>
      )}
    </div>
  );
}
