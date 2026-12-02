import type { Ease } from "../playground/params";

export type OverlapParams = {
  duration: number;
  ease: Ease;
  distance: number;
  /** Seconds each step starts before the previous one ends. */
  overlap: number;
};

export const overlapDefaults: OverlapParams = {
  duration: 0.5,
  ease: "easeOut",
  distance: 120,
  overlap: 0.2,
};

export const dots = [".a", ".b", ".c"] as const;

/** The same sequence for both libraries: each dot starts `overlap` early. */
export function steps(
  p: OverlapParams,
): Array<
  [string, { x: number }, { duration: number; ease: Ease; at?: string }]
> {
  return dots.map((dot, index) => [
    dot,
    { x: p.distance },
    {
      duration: p.duration,
      ease: p.ease,
      at: index === 0 || p.overlap === 0 ? undefined : `-${p.overlap}`,
    },
  ]);
}
