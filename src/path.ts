import type {
  AnimationPlaybackControlsWithThen,
  MotionPath,
  Transition,
  ValueKeyframesDefinition,
} from "motion-dom";

import type { ValueStore } from "./values";

/** The keys a path drives. A later animation on any of them takes the path over. */
export const pathKeys = ["x", "y", "pathRotation"] as const;

/** The path factory in `transition.path`, if it can animate values. */
export function pathOf(
  transition: Transition | undefined,
): MotionPath | undefined {
  const path = (transition as { path?: MotionPath } | undefined)?.path;
  return path?.animateValues ? path : undefined;
}

/**
 * Moves x and y together along `path` with one progress animation, which sets
 * both values every frame. Returns that animation, or `undefined` when the
 * path started nothing.
 */
export function startPath(
  path: MotionPath,
  store: ValueStore,
  x: ValueKeyframesDefinition | undefined,
  y: ValueKeyframesDefinition | undefined,
  transition: Transition | undefined,
): AnimationPlaybackControlsWithThen | undefined {
  // The path writes x and y with `set()`, which would fight an animation
  // already running on either.
  store.value("x").stop();
  store.value("y").stop();

  const target: Record<string, unknown> = {};
  if (x !== undefined) target.x = x;
  if (y !== undefined) target.y = y;

  const animations: AnimationPlaybackControlsWithThen[] = [];
  const delay = (transition as { delay?: number } | undefined)?.delay ?? 0;
  path.animateValues!(
    (key) => store.value(key),
    target,
    transition,
    delay,
    animations,
  );
  return animations[0];
}
