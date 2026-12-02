import {
  animateSingleValue,
  frame,
  getValueTransition,
  GroupAnimationWithThen,
  isMotionValue,
  positionalKeys,
  resolveElements,
  type AnimationPlaybackControlsWithThen,
  type ElementOrSelector,
  type MotionValue,
  type TimelineWithFallback,
  type ValueAnimationTransition,
  type ValueKeyframesDefinition,
} from "motion-dom";
import { createSignal, onCleanup } from "solid-js";

import { useMotionConfig } from "./config";
import { pathKeys, pathOf, startPath } from "./path";
import { useReducedMotion } from "./reduced-motion";
import {
  compileSequence,
  valueKey,
  type SequenceOptions,
  type SequenceSegment,
} from "./sequence";
import type {
  MotionConfigState,
  TargetAndTransition,
  Transition,
} from "./types";
import { claim, sharedValueStore, type ValueStore } from "./values";

export type { SegmentOptions, SequenceOptions, SequenceTime } from "./sequence";

/** A Solid ref whose current element is also the root for selector targets. */
export type AnimateScope<T extends Element = HTMLElement> = ((
  element: T,
) => void) & {
  readonly current: T | undefined;
};

export type AnimateTarget = ElementOrSelector;

/**
 * One entry of a sequence: `[target, definition, options?]`,
 * `[motionValue, keyframes, options?]`, a label, `{ name, at }`, or a nested
 * `{ sequence, at }`. `options.at` places the segment on the sequence's clock.
 */
export type AnimateSegment = SequenceSegment<AnimateTarget>;

/**
 * Segments run one after another unless `at` places them elsewhere on the
 * sequence's clock.
 */
export type AnimateSequence = readonly AnimateSegment[];

type ValueKeyframes<V> = V | readonly (V | null)[];

export interface AnimateFunction {
  (
    target: AnimateTarget,
    definition: TargetAndTransition,
  ): AnimationPlaybackControlsWithThen;
  (
    sequence: AnimateSequence,
    options?: SequenceOptions,
  ): AnimationPlaybackControlsWithThen;
  /** Animates a number and reports each frame through `options.onUpdate`. */
  (
    from: number,
    keyframes: ValueKeyframes<number>,
    options?: ValueAnimationTransition<number>,
  ): AnimationPlaybackControlsWithThen;
  <V extends string | number>(
    value: MotionValue<V>,
    keyframes: ValueKeyframes<V>,
    options?: ValueAnimationTransition<V>,
  ): AnimationPlaybackControlsWithThen;
}

/**
 * The store for an element `animate()` targets. Shared with any
 * `createMotion` binding on the same node through `sharedValueStore`, rather
 * than built fresh here, so a value one side is driving keeps receiving the
 * other's updates instead of losing its DOM binding to a second, independent
 * `MotionValue` for the same key.
 */
function storeFor(element: Element): ValueStore {
  return sharedValueStore(element as HTMLElement | SVGElement, {}, new Map());
}

/**
 * Element lists are arrays too. A sequence holds tuples, labels and plain
 * objects; an element list holds only nodes. An empty array fits both, and is
 * resolved by arity the way the overloads are: a target call passes a
 * definition.
 */
function isSequence(
  targetOrSequence: unknown,
  definition: unknown,
): targetOrSequence is AnimateSequence {
  if (!Array.isArray(targetOrSequence)) return false;
  if (targetOrSequence.length === 0) return definition === undefined;
  return targetOrSequence.some(
    (entry) =>
      typeof entry === "string" ||
      Array.isArray(entry) ||
      (typeof entry === "object" && entry !== null && !("nodeType" in entry)),
  );
}

/**
 * Reduced motion disables positional animation, while `skipAnimations` tells
 * motion-dom to apply the target immediately.
 */
function resolveTransition(
  key: string,
  transition: Transition | undefined,
  config: MotionConfigState,
  prefersReducedMotion: () => boolean,
): Transition | undefined {
  const reducedMotion =
    config.reducedMotion === "always" ||
    (config.reducedMotion === "user" && prefersReducedMotion());
  const own = transition ?? config.transition;

  if (reducedMotion && positionalKeys.has(key)) {
    return { type: false } as Transition;
  }
  if (!config.skipAnimations) return own;
  return { ...own, skipAnimations: true } as Transition;
}

/**
 * Proxy controls to the group animation, which is created on the update frame.
 *
 * A caller can reach for these controls in the same tick as `animate()`,
 * before that frame has run and `getActive()` has anything to return.
 * `pause`, `complete`, `time`, `speed` and `attachTimeline` queue themselves
 * in that case instead of silently doing nothing, and `applyPending` (the
 * second return value) replays the queue in order once the real animation
 * exists. `play`, `stop` and `cancel` need no queue: playing is already the
 * state a fresh animation starts in, and `stop` settles `finished` itself
 * without waiting on `getActive()` at all.
 */
function delegatedControls(
  finished: Promise<void>,
  getActive: () => AnimationPlaybackControlsWithThen | undefined,
  stop: VoidFunction,
): [controls: AnimationPlaybackControlsWithThen, applyPending: VoidFunction] {
  let pending: Array<(active: AnimationPlaybackControlsWithThen) => void> = [];

  const runOrQueue = (
    op: (active: AnimationPlaybackControlsWithThen) => void,
  ): void => {
    const active = getActive();
    if (active) {
      op(active);
      return;
    }
    pending.push(op);
  };

  const applyPending = (): void => {
    const active = getActive();
    if (!active || pending.length === 0) return;
    const queued = pending;
    pending = [];
    for (const op of queued) op(active);
  };

  const controls: AnimationPlaybackControlsWithThen = {
    get time() {
      return getActive()?.time ?? 0;
    },
    set time(value: number) {
      runOrQueue((active) => {
        active.time = value;
      });
    },
    get speed() {
      return getActive()?.speed ?? 1;
    },
    set speed(value: number) {
      runOrQueue((active) => {
        active.speed = value;
      });
    },
    get startTime() {
      return getActive()?.startTime ?? null;
    },
    get state() {
      return getActive()?.state ?? "idle";
    },
    get duration() {
      return getActive()?.duration ?? 0;
    },
    get iterationDuration() {
      return getActive()?.iterationDuration ?? 0;
    },
    finished,
    stop,
    play() {
      getActive()?.play();
    },
    pause() {
      runOrQueue((active) => active.pause());
    },
    complete() {
      runOrQueue((active) => active.complete());
    },
    cancel() {
      stop();
      getActive()?.cancel();
    },
    attachTimeline: (timeline: TimelineWithFallback) => {
      const active = getActive();
      if (active) return active.attachTimeline(timeline);

      let cancelled = false;
      let detach: VoidFunction | undefined;
      pending.push((realized) => {
        if (cancelled) return;
        detach = realized.attachTimeline(timeline);
      });
      return () => {
        cancelled = true;
        detach?.();
      };
    },
    then: (onResolve, onReject) => finished.then(onResolve, onReject),
  };

  return [controls, applyPending];
}

/**
 * `current` is the scope element the ref supplies once it mounts. Before
 * that there is no root to search a selector target from, and `resolveElements`
 * asked for one without a scope falls back to `document.querySelectorAll`,
 * which both escapes the intended scope to the whole page and throws where
 * `document` doesn't exist at all (SSR). So a selector target simply resolves
 * to no elements until the scope has a root to search from; every other
 * target shape names its own elements directly and needs no root regardless.
 */
function resolveScopedElements(
  target: AnimateTarget,
  current: Element | undefined,
): Element[] {
  if (current) return resolveElements(target, { current, animations: [] });
  if (typeof target === "string") return [];
  return resolveElements(target);
}

/**
 * Registers an animation the call waits on. `owner` and `keys` name what it
 * drives, so a later call on them takes it over. `interrupt` stops an
 * animation that `MotionValue.start()` does not stop by itself, such as a
 * path setting x and y from outside them.
 */
type Register = (
  owner: object,
  keys: readonly string[],
  animation: AnimationPlaybackControlsWithThen | undefined,
  interrupt?: VoidFunction,
) => void;

/**
 * Runs `start` on motion-dom's update frame, so every animation it creates
 * reads that frame's clock, and settles once all of them have finished or
 * been taken over. `onSettled` runs only when they finish, not on `stop()`.
 */
function runAnimations(
  start: (register: Register) => void,
  onSettled: VoidFunction,
): AnimationPlaybackControlsWithThen {
  let active: GroupAnimationWithThen | undefined;
  let settle: VoidFunction | undefined;
  let applyPending: VoidFunction = () => undefined;

  // How many animations this call is still waiting on. Each counts down
  // once, whichever comes first: its own `finished`, or a later call claiming
  // what it drives. motion-dom's `MotionValue.start` stops the animation it
  // replaces without settling its `finished`, so the claim is what reports it.
  let pending = 0;

  const finished = new Promise<void>((resolve) => {
    settle = resolve;

    frame.update(() => {
      if (!settle) return;

      const animations: AnimationPlaybackControlsWithThen[] = [];
      start((owner, keys, animation, interrupt) => {
        if (!animation) {
          // motion resolved this target instantly, but `value.start()` still
          // took the value from whoever drove it. The claim tells them.
          for (const key of keys) claim(owner, key, () => undefined);
          return;
        }

        animations.push(animation);
        pending += 1;

        let done = false;
        const finishOne = () => {
          if (done) return;
          done = true;
          pending -= 1;
          if (pending > 0 || !settle) return;
          onSettled();
          settle();
        };
        const superseded = () => {
          if (!done) interrupt?.();
          finishOne();
        };

        animation.finished.catch(() => undefined).finally(finishOne);
        for (const key of keys) claim(owner, key, superseded);
      });

      // Motion resolves an instant target without creating an animation, but
      // applies the final value on a `frame.update` it schedules from here.
      // Settling on this frame would let `transitionEnd` land before that
      // write, so settle on the next update, queued behind motion's.
      if (animations.length === 0) {
        frame.update(() => {
          if (!settle) return;
          onSettled();
          settle();
        });
        return;
      }

      active = new GroupAnimationWithThen(animations);
      applyPending();
    });
  });

  const stop = () => {
    if (!settle) return;
    const resolve = settle;
    settle = undefined;
    active?.stop();
    // motion-dom's `stop()` tears down the driver without settling `finished`,
    // so a stopped run settles its own promise.
    resolve();
  };

  const [controls, flush] = delegatedControls(finished, () => active, stop);
  applyPending = flush;
  return controls;
}

function applyValues(
  elements: readonly Element[],
  values: Record<string, unknown> | undefined,
): void {
  if (!values) return;
  for (const element of elements) {
    const store = storeFor(element);
    for (const [key, value] of Object.entries(values)) {
      store.set(key, value as string | number);
    }
  }
}

/**
 * Resolve targets now so selector scope is stable. Animations start on the
 * update frame (see `runAnimations`).
 */
function runTarget(
  target: AnimateTarget,
  definition: TargetAndTransition,
  current: Element | undefined,
  config: MotionConfigState,
  prefersReducedMotion: () => boolean,
): AnimationPlaybackControlsWithThen {
  const elements = resolveScopedElements(target, current);
  const { transition, transitionEnd, ...values } = definition;
  const targetValues = values as Record<string, unknown>;

  return runAnimations(
    (register) => {
      const xTransition = resolveTransition(
        "x",
        transition,
        config,
        prefersReducedMotion,
      );
      const path =
        ("x" in targetValues || "y" in targetValues) &&
        !(xTransition as { skipAnimations?: boolean } | undefined)
          ?.skipAnimations
          ? pathOf(getValueTransition(xTransition, "x"))
          : undefined;

      for (const element of elements) {
        const store = storeFor(element);

        if (path) {
          const animation = startPath(
            path,
            store,
            targetValues.x as ValueKeyframesDefinition | undefined,
            targetValues.y as ValueKeyframesDefinition | undefined,
            xTransition,
          );
          register(element, pathKeys, animation, () => animation?.stop());
        }

        for (const [key, value] of Object.entries(targetValues)) {
          if (value === undefined || value === null) continue;
          if (path && (key === "x" || key === "y")) continue;

          register(
            element,
            [key],
            store.animate(
              key,
              value as ValueKeyframesDefinition,
              resolveTransition(key, transition, config, prefersReducedMotion),
            ),
          );
        }
      }
    },
    () => applyValues(elements, transitionEnd),
  );
}

/**
 * Compiles the sequence onto one clock and starts one animation per element
 * and property, all as long as the sequence.
 */
function runSequence(
  sequence: AnimateSequence,
  options: SequenceOptions,
  current: Element | undefined,
  config: MotionConfigState,
  prefersReducedMotion: () => boolean,
): AnimationPlaybackControlsWithThen {
  const { tracks, transitionEnd } = compileSequence(
    sequence,
    options,
    (target: AnimateTarget) => resolveScopedElements(target, current),
  );

  // Nothing to start, so nothing to wait a frame for.
  if (tracks.size === 0) {
    return delegatedControls(
      Promise.resolve(),
      () => undefined,
      () => undefined,
    )[0];
  }

  return runAnimations(
    (register) => {
      for (const [subject, byKey] of tracks) {
        if (isMotionValue(subject)) {
          const track = byKey.get(valueKey)!;
          register(
            subject,
            [valueKey],
            animateSingleValue(
              subject,
              track.keyframes as never,
              resolveTransition(
                valueKey,
                track.transition,
                config,
                prefersReducedMotion,
              ) as ValueAnimationTransition,
            ),
          );
          continue;
        }

        const store = storeFor(subject);
        for (const [key, track] of byKey) {
          register(
            subject,
            [key],
            store.animate(
              key,
              track.keyframes as ValueKeyframesDefinition,
              resolveTransition(
                key,
                track.transition,
                config,
                prefersReducedMotion,
              ),
            ),
          );
        }
      }
    },
    () => {
      for (const [elements, values] of transitionEnd) {
        applyValues(elements, values);
      }
    },
  );
}

/** Animates a number or a `MotionValue` that no element owns. */
function runValue(
  from: number | MotionValue,
  keyframes: ValueKeyframes<string | number>,
  options: ValueAnimationTransition | undefined,
  config: MotionConfigState,
): AnimationPlaybackControlsWithThen {
  const transition = (
    config.skipAnimations ? { ...options, skipAnimations: true } : options
  ) as ValueAnimationTransition;

  return runAnimations(
    (register) => {
      const animation = animateSingleValue(
        from as MotionValue,
        keyframes as never,
        transition,
      );
      // A number gets a fresh value each call, so only a shared `MotionValue`
      // can be taken over.
      if (isMotionValue(from)) register(from, [valueKey], animation);
      else register({}, [], animation);
    },
    () => undefined,
  );
}

/** Create a Solid ref and an imperative animation function for its scope. */
export function createAnimate<T extends Element = HTMLElement>(): [
  scope: AnimateScope<T>,
  animate: AnimateFunction,
] {
  const [element, setElement] = createSignal<T>();

  // Solid refs are callbacks, so add `current` to the callable ref shape.
  const scope = ((node: T) =>
    setElement(() => node)) as unknown as AnimateScope<T>;
  Object.defineProperty(scope, "current", { get: () => element() });

  const prefersReducedMotion = useReducedMotion();
  const config = useMotionConfig();

  const running: AnimationPlaybackControlsWithThen[] = [];
  const track = (animation: AnimationPlaybackControlsWithThen) => {
    running.push(animation);
    animation.finished
      .catch(() => undefined)
      .finally(() => {
        const index = running.indexOf(animation);
        if (index !== -1) running.splice(index, 1);
      });
  };

  // Stop animations when the scope unmounts so detached elements stop receiving
  // frames.
  onCleanup(() => {
    for (const animation of running) animation.stop();
    running.length = 0;
  });

  const animate = ((
    subject: AnimateTarget | AnimateSequence | number | MotionValue,
    definition?: unknown,
    options?: ValueAnimationTransition,
  ): AnimationPlaybackControlsWithThen => {
    const current = element();

    let result: AnimationPlaybackControlsWithThen;
    if (typeof subject === "number" || isMotionValue(subject)) {
      result = runValue(
        subject,
        definition as ValueKeyframes<string | number>,
        options,
        config,
      );
    } else if (isSequence(subject, definition)) {
      result = runSequence(
        subject,
        (definition as SequenceOptions | undefined) ?? {},
        current,
        config,
        prefersReducedMotion,
      );
    } else {
      result = runTarget(
        subject as AnimateTarget,
        definition as TargetAndTransition,
        current,
        config,
        prefersReducedMotion,
      );
    }

    track(result);
    return result;
  }) as AnimateFunction;

  return [scope, animate];
}
