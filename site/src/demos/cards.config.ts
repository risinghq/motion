import { springDefaults, type TransitionParams } from "../playground/params";

export type CardsParams = TransitionParams & { backdrop: boolean };

export const cardsDefaults: CardsParams = {
  ...springDefaults,
  stiffness: 380,
  damping: 32,
  backdrop: true,
};

export interface Card {
  id: string;
  title: string;
  body: string;
  hue: number;
}

export const cards: Card[] = [
  {
    id: "dunes",
    title: "Dunes",
    body: "Each card shares a layoutId with its open view.",
    hue: 42,
  },
  {
    id: "tide",
    title: "Tide",
    body: "The open view grows out of the card you clicked.",
    hue: 210,
  },
  {
    id: "moss",
    title: "Moss",
    body: "Close it and it shrinks back into its slot.",
    hue: 140,
  },
];

export const fade = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
} as const;
