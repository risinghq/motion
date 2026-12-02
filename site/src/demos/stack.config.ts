import { springDefaults, type TransitionParams } from "../playground/params";

export type StackParams = TransitionParams & { shrink: number };

export const stackDefaults: StackParams = {
  ...springDefaults,
  stiffness: 400,
  damping: 30,
  shrink: 0.06,
};

export const notices = [
  "Build passed on master",
  "Ana commented on #42",
  "Deploy finished",
  "3 new followers",
];

/** Where a card sits when `depth` cards are in front of it. */
export function placed(depth: number, p: StackParams) {
  return { y: depth * 12, scale: 1 - depth * p.shrink, opacity: 1 };
}

export const dismissed = { x: 280, opacity: 0 } as const;
