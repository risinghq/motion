import {
  MotionValue,
  attachFollow,
  cancelFrame,
  frame,
  isMotionValue,
  mapValue,
  transformValue,
  type FrameData,
  type MapInputRange,
  type MotionValueEventCallbacks,
  type TransformOptions,
} from "motion-dom";
import { createEffect, onCleanup, untrack } from "solid-js";

import type { MotionStyle, MotionStyleValue, Transition } from "./types";

export type MotionSource<T> = T | (() => T) | MotionValue<T>;

/** A literal `0` is a `number` value, not a value that can only be `0`. */
type Widen<T extends string | number> = T extends number ? number : string;

/**
 * Creates a MotionValue from a literal, Solid accessor, or MotionValue.
 *
 * Solid accessors bridge into motion through an effect: the signal stays the
 * source of truth, and every change calls `set`. Those writes bypass Solid's
 * render path entirely, going straight to the element on the frame loop, so
 * nothing re-renders when the value moves. With a `transition`, a change does
 * not jump to the new value, it retargets the spring: `attachFollow`
 * intercepts `set` and animates from the value's current position and
 * velocity rather than restarting it. Cleanup follows the owner, so a
 * component unmounting destroys the value and tears down its subscriptions
 * with it.
 */
export function createMotionValue<T extends string | number>(
  source: MotionSource<T>,
  transition?: Transition,
): MotionValue<Widen<T>>;
export function createMotionValue<T extends string | number>(
  source: MotionSource<T>,
  transition?: Transition,
): MotionValue<T> {
  const value = new MotionValue(untrack(() => read(source)));
  onCleanup(() => value.destroy());

  if (isMotionValue(source)) {
    // MotionValue sources are outside Solid's graph, so subscribe directly.
    // attachFollow handles the subscription when a transition is requested.
    onCleanup(
      transition
        ? attachFollow(value, source, transition)
        : source.on("change", (latest: T) => value.set(latest)),
    );
    return value;
  }

  // Accessor updates call set, so attach the transition before creating the effect.
  if (transition) attachFollow(value, value.get(), transition);
  if (typeof source === "function") {
    createEffect(source as () => T, (latest) => value.set(latest));
  }

  return value;
}

/** Tracks a source's velocity and decays it after the source stops changing. */
export function createVelocity(
  source: MotionValue<number>,
): MotionValue<number> {
  const velocity = new MotionValue(source.getVelocity());
  onCleanup(() => velocity.destroy());

  const sample = () => {
    const latest = source.getVelocity();
    velocity.set(latest);
    if (latest) frame.update(sample);
  };

  onCleanup(source.on("change", () => frame.update(sample, false, true)));
  // A sample queued before disposal must not update the destroyed value.
  onCleanup(() => cancelFrame(sample));

  return velocity;
}

/** Tracks elapsed milliseconds using the frame loop's shared clock. */
export function createTime(): MotionValue<number> {
  const value = new MotionValue(0);
  onCleanup(() => value.destroy());

  let start: number | undefined;
  const tick = ({ timestamp }: FrameData) => {
    start ??= timestamp;
    value.set(timestamp - start);
  };

  frame.update(tick, true);
  onCleanup(() => cancelFrame(tick));

  return value;
}

/**
 * A value derived from other motion values, recomputed on the frame loop.
 * The range form maps a numeric value from one range to another. The function
 * form tracks every motion value it reads with `get()`. Solid signals read
 * inside it are not tracked: put them in an accessor in `style`.
 */
export function createTransform<O>(
  input: MotionValue<number>,
  inputRange: MapInputRange,
  outputRange: O[],
  options?: TransformOptions<O>,
): MotionValue<O>;
export function createTransform<O>(compute: () => O): MotionValue<O>;
export function createTransform<O>(
  inputOrCompute: MotionValue<number> | (() => O),
  inputRange?: MapInputRange,
  outputRange?: O[],
  options?: TransformOptions<O>,
): MotionValue<O> {
  const value =
    typeof inputOrCompute === "function"
      ? transformValue(inputOrCompute)
      : mapValue(inputOrCompute, inputRange!, outputRange!, options);
  onCleanup(() => value.destroy());
  return value;
}

/**
 * A string value built from motion values, for compound properties such as
 * `filter`. A tagged template: motion values in it are tracked, plain strings
 * and numbers pass through.
 * Example: createMotionTemplate`blur(${radius}px)`
 */
export function createMotionTemplate(
  fragments: TemplateStringsArray,
  ...values: Array<MotionValue<string> | MotionValue<number> | string | number>
): MotionValue<string> {
  return createTransform(() =>
    fragments.reduce((result, fragment, index) => {
      const insert = values[index - 1];
      const text = isMotionValue(insert) ? insert.get() : insert;
      return result + text + fragment;
    }),
  );
}

/**
 * Runs `callback` whenever the value raises `event`, and stops with the owner.
 * `change` fires on every update; the animation events fire as an animation
 * driving the value starts, completes or is cancelled.
 */
export function createMotionValueEvent<
  V,
  E extends keyof MotionValueEventCallbacks<V>,
>(
  value: MotionValue<V>,
  event: E,
  callback: MotionValueEventCallbacks<V>[E],
): void {
  onCleanup(value.on(event, callback));
}

/**
 * Calls `callback` on every animation frame until the owner is cleaned up.
 * `time` is milliseconds since the first frame and `delta` since the previous
 * one.
 */
export function createAnimationFrame(
  callback: (time: number, delta: number) => void,
): void {
  let start: number | undefined;
  const tick = ({ timestamp, delta }: FrameData) => {
    start ??= timestamp;
    callback(timestamp - start, delta);
  };

  frame.update(tick, true);
  onCleanup(() => cancelFrame(tick));
}

function read<T extends string | number>(source: MotionSource<T>): T {
  if (typeof source === "function") return source();
  // The unparameterized guard needs a cast back to MotionValue<T>.
  if (isMotionValue(source)) return source.get() as T;
  return source as T;
}

function isMotionStyleValue(entry: unknown): entry is MotionStyleValue {
  return typeof entry === "function" || isMotionValue(entry);
}

/**
 * The entries of a style the DOM owns, with everything motion drives removed.
 *
 * Motion-driven entries are bound to the element already, and `setProperty`
 * cannot take a function or a `MotionValue`. Filtering them here means the
 * result does not depend on the merge order hiding them.
 */
export function plainStyle(
  style: MotionStyle | undefined,
): Record<string, unknown> {
  if (!style) return {};

  const plain: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(style)) {
    if (!isMotionStyleValue(entry)) plain[key] = entry;
  }
  return plain;
}

/**
 * The caller's style with each Solid accessor replaced by its value. A
 * `MotionValue` stays, because Solid does not know when it changes.
 */
export function readAccessors(
  style: MotionStyle | undefined,
): MotionStyle | undefined {
  if (!style) return undefined;

  return Object.fromEntries(
    Object.entries(style).map(([key, entry]) => [
      key,
      typeof entry === "function" ? entry() : entry,
    ]),
  );
}

/**
 * The caller's style with every entry resolved to its current value, including
 * a `MotionValue` motion otherwise drives itself.
 *
 * Layout projection needs this rather than `plainStyle`: motion-dom reads
 * `pointerEvents` (and composes a caller-set `transform`) straight off this
 * value on every paint, never off the animated `latestValues`, so a
 * motion-driven entry that `plainStyle` would drop has to resolve here instead.
 */
export function resolveStyle(
  style: MotionStyle | undefined,
): Record<string, unknown> {
  if (!style) return {};

  const resolved: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(style)) {
    resolved[key] = read(entry as MotionSource<string | number>);
  }
  return resolved;
}

export interface BoundStyle {
  values: Map<string, MotionValue>;
  /**
   * Initial values to paint before a bound MotionValue changes.
   *
   * Binding a value does not schedule the initial composite render: motion
   * records it in the shared style state but only repaints when the value
   * next *changes*. Skipping or bypassing `painted` can leave a transform
   * bound at, say, `x: 50` rendering as `transform: none` until something
   * moves.
   */
  painted: Record<string, string | number>;
}

/**
 * Separates the style entries motion owns from the plain CSS the DOM owns.
 *
 * Bindings are read once, not tracked: which keys motion drives describes the
 * element, like `initial` does. Reading this reactively, or changing which
 * keys are driven mid-life, would need unbinding and rebinding the shared
 * transform composite; skipping that can leave stale transform bindings,
 * duplicate subscriptions, or leaks.
 */
export function readStyleValues(
  style: () => MotionStyle | undefined,
  /** Whether motion also drives a plain entry, by the name motion gives it. */
  drivesPlain: (name: string) => boolean,
): BoundStyle {
  const values = new Map<string, MotionValue>();
  const painted: Record<string, string | number> = {};

  for (const [key, entry] of Object.entries(style() ?? {})) {
    const name = toMotionName(key);
    if (!isMotionStyleValue(entry) && !drivesPlain(name)) continue;

    const value = isMotionValue(entry)
      ? entry
      : createMotionValue(() => readEntry(style(), key));

    values.set(name, value);
    painted[name] = value.get() as string | number;
  }

  return { values, painted };
}

/** An entry's current value, or the empty string that clears the property. */
function readEntry(
  style: MotionStyle | undefined,
  key: string,
): string | number {
  const entry = (style as Record<string, unknown> | undefined)?.[key];
  return read((entry ?? "") as MotionSource<string | number>);
}

/**
 * A style key as motion spells it. Motion looks its entries up by property name
 * (`borderRadius`), while a Solid style object is written the way CSS spells
 * them, because Solid sets an object entry with `setProperty`. Custom
 * properties keep their CSS name in both.
 */
export function toMotionName(key: string): string {
  if (key.startsWith("--")) return key;
  return key.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
}
