import {
  createGeneratorEasing,
  defaultOffset,
  fillOffset,
  isGenerator,
  isMotionValue,
  mixNumber,
  spring,
  type AnimationGeneratorType,
  type MotionValue,
  type TargetAndTransition,
  type Transition,
  type Tween,
} from "motion-dom";

/** One easing: a name, a cubic bezier, or a function. */
type Easing = Extract<
  NonNullable<Tween["ease"]>,
  string | readonly number[] | ((progress: number) => number)
>;

/** A list of easings, one per keyframe gap, unlike a bezier's four numbers. */
function isEasingList(ease: Easing | Easing[]): ease is Easing[] {
  return Array.isArray(ease) && typeof ease[0] !== "number";
}

/** The timing fields a segment reads before the rest goes to its value. */
interface SegmentTiming {
  delay?: number | ((index: number, count: number) => number);
  type?: AnimationGeneratorType;
  repeat?: number;
  repeatType?: string;
  repeatDelay?: number;
  times?: number[];
  ease?: Easing | Easing[];
  duration?: number;
}

/**
 * When a segment starts.
 *
 * - a number: seconds from the start of the sequence (or of the nested
 *   sequence it sits in);
 * - `"+0.5"` / `"-0.5"`: relative to the end of the previous segment;
 * - `"<"`: with the previous segment, `"<0.2"` 0.2 s after it starts;
 * - a label, or `"label+0.3"`.
 */
export type SequenceTime = number | string;

export type SegmentOptions = Transition & { at?: SequenceTime };

/** A sequence entry: element targets, a value, a label or a nested sequence. */
export type SequenceSegment<Target> =
  | readonly [
      target: Target,
      definition: TargetAndTransition,
      options?: SegmentOptions,
    ]
  | readonly [
      value: MotionValue,
      keyframes: string | number | readonly (string | number | null)[],
      options?: SegmentOptions,
    ]
  | string
  | { readonly name: string; readonly at?: SequenceTime }
  | {
      readonly sequence: readonly SequenceSegment<Target>[];
      readonly at?: SequenceTime;
    };

export type SequenceOptions = Transition & {
  /** The transition each segment starts from. */
  defaultTransition?: Transition;
};

/** One value's whole timeline, ready for a single animation. */
export interface Track {
  keyframes: unknown[];
  transition: Transition;
}

export interface CompiledSequence<Subject> {
  tracks: Map<Subject | MotionValue, Map<string, Track>>;
  /** Applied in segment order once the whole sequence has settled. */
  transitionEnd: Array<[subjects: Subject[], values: Record<string, unknown>]>;
  duration: number;
}

interface Keyframe {
  value: unknown;
  at: number;
  easing: Easing | undefined;
}

/** A track's key for a `MotionValue` subject, which has no property name. */
export const valueKey = "default";

const defaultSegmentEasing = "easeInOut";
/** Above this, a segment's repeat would leave dead time or explode the keyframes. */
const maxRepeat = 20;

/**
 * Lays every segment out on one clock, so each element and property animates
 * once over the whole sequence with `times` placing its keyframes. One
 * animation per value keeps the work off the main thread where WAAPI can take
 * it, and lets the controls seek, pause or reverse the sequence as a whole.
 *
 * The layout follows Motion's `animate(sequence)`, so timings written for it
 * carry over.
 */
export function compileSequence<Target, Subject extends object>(
  sequence: readonly SequenceSegment<Target>[],
  { defaultTransition = {}, ...sequenceTransition }: SequenceOptions,
  resolve: (target: Target) => Subject[],
): CompiledSequence<Subject> {
  const defaultDuration =
    (defaultTransition as { duration?: number }).duration || 0.3;
  const timelines = new Map<Subject | MotionValue, Map<string, Keyframe[]>>();
  const transitionEnd: CompiledSequence<Subject>["transitionEnd"] = [];
  const labels = new Map<string, number>();
  let prevTime = 0;
  let currentTime = 0;
  let totalDuration = 0;

  const timelineFor = (subject: Subject | MotionValue, key: string) => {
    let byKey = timelines.get(subject);
    if (!byKey) {
      byKey = new Map();
      timelines.set(subject, byKey);
    }
    let keyframes = byKey.get(key);
    if (!keyframes) {
      keyframes = [];
      byKey.set(key, keyframes);
    }
    return keyframes;
  };

  /** Places one value's keyframes from `currentTime`. Returns where it ends, relative to it. */
  const place = (
    timeline: Keyframe[],
    keyframesDefinition: unknown,
    transition: Transition,
    index: number,
    count: number,
  ): number => {
    const {
      delay = 0,
      type = (defaultTransition as SegmentTiming).type ?? "keyframes",
      repeat,
      repeatType,
      repeatDelay = 0,
      times: givenTimes,
      ease: givenEase,
      duration: givenDuration,
      ...rest
    } = transition as SegmentTiming;
    const keyframes: unknown[] = Array.isArray(keyframesDefinition)
      ? [...keyframesDefinition]
      : [keyframesDefinition];
    const times = givenTimes ? [...givenTimes] : defaultOffset(keyframes);
    let ease: Easing | Easing[] =
      givenEase ??
      (defaultTransition as { ease?: Easing }).ease ??
      ("easeOut" as Easing);
    let duration = givenDuration;

    const startDelay =
      typeof delay === "function" ? delay(index, count) : delay;

    // A sequence is one keyframes animation per value, so a spring becomes an
    // easing curve sampled over the distance it travels.
    const generator = isGenerator(type)
      ? type
      : type === "spring"
        ? spring
        : undefined;
    if (generator && keyframes.length <= 2) {
      const delta =
        keyframes.length === 2 &&
        typeof keyframes[0] === "number" &&
        typeof keyframes[1] === "number"
          ? Math.abs(keyframes[1] - keyframes[0])
          : 100;
      const springOptions: Record<string, unknown> = {
        ...defaultTransition,
        ...rest,
      };
      if (duration !== undefined) springOptions.duration = duration * 1000;
      const sampled = createGeneratorEasing(
        springOptions as never,
        delta || 100,
        generator,
      );
      ease = sampled.ease;
      duration = sampled.duration;
    }
    duration ??= defaultDuration;

    if (times.length === 1 && times[0] === 0) times[1] = 1;
    const missing = times.length - keyframes.length;
    if (missing > 0) fillOffset(times, missing);

    // A lone keyframe starts from wherever the value is when the segment begins.
    if (keyframes.length === 1) keyframes.unshift(null);

    if (repeat && repeat < maxRepeat) {
      ({ duration, ease } = unrollRepeat(
        keyframes,
        times,
        ease,
        duration,
        repeat,
        repeatType,
        repeatDelay,
      ));
    }

    const start = currentTime + startDelay;
    const end = start + duration;
    splice(timeline, keyframes, ease, times, start, end);
    totalDuration = Math.max(end, totalDuration);
    return startDelay + duration;
  };

  const layOut = (
    segments: readonly SequenceSegment<Target>[],
    base: number,
  ): number => {
    let sequenceEnd = base;
    const resolveTime = (at: SequenceTime) =>
      typeof at === "number"
        ? base + at
        : nextTime(currentTime, at, prevTime, labels);

    for (const segment of segments) {
      if (typeof segment === "string") {
        labels.set(segment, currentTime);
        continue;
      }
      if (!Array.isArray(segment)) {
        const entry = segment as Exclude<
          SequenceSegment<Target>,
          string | readonly unknown[]
        >;
        const start =
          entry.at === undefined ? currentTime : resolveTime(entry.at);
        if ("sequence" in entry) {
          // A nested sequence counts as one segment: "<" points at its start
          // and the next segment follows its end.
          prevTime = currentTime = start;
          currentTime = layOut(entry.sequence, start);
          prevTime = start;
          sequenceEnd = Math.max(sequenceEnd, currentTime);
        } else {
          labels.set(entry.name, start);
        }
        continue;
      }

      const [subject, definition, options = {}] = segment as readonly [
        unknown,
        unknown,
        SegmentOptions?,
      ];
      const { at, ...optionTransition } = options;
      if (at !== undefined) currentTime = resolveTime(at);

      let maxDuration = 0;
      if (isMotionValue(subject)) {
        maxDuration = place(
          timelineFor(subject, valueKey),
          definition,
          optionTransition as Transition,
          0,
          1,
        );
      } else {
        const {
          transition: ownTransition,
          transitionEnd: end,
          ...values
        } = definition as TargetAndTransition;
        const transition = {
          ...ownTransition,
          ...optionTransition,
        } as Transition;
        const subjects = resolve(subject as Target);
        if (end && subjects.length > 0) transitionEnd.push([subjects, end]);

        for (let index = 0; index < subjects.length; index++) {
          for (const key in values) {
            const value = (values as Record<string, unknown>)[key];
            if (value === undefined || value === null) continue;
            maxDuration = Math.max(
              maxDuration,
              place(
                timelineFor(subjects[index]!, key),
                value,
                valueTransition(transition, key),
                index,
                subjects.length,
              ),
            );
          }
        }
      }

      prevTime = currentTime;
      currentTime += maxDuration;
      sequenceEnd = Math.max(sequenceEnd, currentTime);
    }
    return sequenceEnd;
  };

  layOut(sequence, 0);

  // Springs already became easing curves above, and a spring cannot run more
  // than two keyframes.
  const { type: _type, ...trackDefaults } = defaultTransition as {
    type?: unknown;
  };
  const tracks: CompiledSequence<Subject>["tracks"] = new Map();
  for (const [subject, byKey] of timelines) {
    const subjectTracks = new Map<string, Track>();
    tracks.set(subject, subjectTracks);
    for (const [key, timeline] of byKey) {
      subjectTracks.set(
        key,
        toTrack(timeline, totalDuration, trackDefaults, sequenceTransition),
      );
    }
  }

  return { tracks, transitionEnd, duration: totalDuration };
}

/** Turns absolute keyframe times into one animation over the whole sequence. */
function toTrack(
  timeline: Keyframe[],
  totalDuration: number,
  defaults: object,
  sequenceTransition: object,
): Track {
  timeline.sort(byTime);
  const keyframes: unknown[] = [];
  const times: number[] = [];
  const ease: Easing[] = [];
  for (const { value, at, easing } of timeline) {
    keyframes.push(value);
    times.push(totalDuration === 0 ? 1 : at / totalDuration);
    ease.push(easing ?? "easeOut");
  }

  // Hold the first keyframe from the start of the sequence, and the last one
  // until its end. `null` holds whatever value precedes it.
  if (times[0] !== 0) {
    times.unshift(0);
    keyframes.unshift(keyframes[0]);
    ease.unshift(defaultSegmentEasing);
  }
  if (times[times.length - 1] !== 1) {
    times.push(1);
    keyframes.push(null);
  }

  return {
    keyframes,
    transition: {
      ...defaults,
      duration: totalDuration,
      ease,
      times,
      ...sequenceTransition,
    } as Transition,
  };
}

/** Puts a segment's keyframes between `start` and `end`, replacing any already there. */
function splice(
  timeline: Keyframe[],
  keyframes: unknown[],
  ease: Easing | Easing[],
  times: number[],
  start: number,
  end: number,
): void {
  for (let index = timeline.length - 1; index >= 0; index--) {
    const { at } = timeline[index]!;
    if (at > start && at < end) timeline.splice(index, 1);
  }
  for (let index = 0; index < keyframes.length; index++) {
    timeline.push({
      value: keyframes[index],
      at: mixNumber(start, end, times[index]!),
      easing: easingAt(ease, index),
    });
  }
}

function easingAt(ease: Easing | Easing[], index: number): Easing | undefined {
  if (!isEasingList(ease)) return ease;
  const length = ease.length;
  return ease[((index % length) + length) % length];
}

/** A `null` keyframe at the same time as a real one comes after it. */
function byTime(a: Keyframe, b: Keyframe): number {
  if (a.at !== b.at) return a.at - b.at;
  if (a.value === null) return 1;
  if (b.value === null) return -1;
  return 0;
}

/**
 * Writes `repeat` more iterations into the keyframes. A segment has to end on
 * the sequence's clock, so it cannot hand `repeat` to the animation.
 */
function unrollRepeat(
  keyframes: unknown[],
  times: number[],
  givenEase: Easing | Easing[],
  duration: number,
  repeat: number,
  repeatType: string | undefined,
  repeatDelay: number,
): { duration: number; ease: Easing[] } {
  const delayUnits = duration > 0 ? repeatDelay / duration : 0;
  const ease = isEasingList(givenEase) ? [...givenEase] : [givenEase];
  const originalKeyframes = [...keyframes];
  const originalTimes = [...times];
  const originalEase = [...ease];

  // Alternate iterations run backwards. "mirror" keeps each easing; "reverse"
  // also plays the easings backwards.
  const flips = repeatType === "reverse" || repeatType === "mirror";
  const flippedKeyframes = flips
    ? [...originalKeyframes].reverse()
    : originalKeyframes;
  const flippedEase =
    repeatType === "reverse"
      ? [...originalEase]
          .reverse()
          .map((easing) =>
            typeof easing === "function" ? reverseEasing(easing) : easing,
          )
      : originalEase;

  for (let iteration = 0; iteration < repeat; iteration++) {
    const flipped = flips && iteration % 2 === 0;
    const iterationKeyframes = flipped ? flippedKeyframes : originalKeyframes;
    const iterationEase = flipped ? flippedEase : originalEase;
    const offset = (iteration + 1) * (1 + delayUnits);

    // Hold the last value through the repeat delay.
    if (delayUnits > 0) {
      keyframes.push(keyframes[keyframes.length - 1]);
      times.push(offset);
      ease.push("linear");
    }
    keyframes.push(...iterationKeyframes);
    for (let index = 0; index < iterationKeyframes.length; index++) {
      times.push(originalTimes[index]! + offset);
      ease.push(index === 0 ? "linear" : easingAt(iterationEase, index - 1)!);
    }
  }

  const units = repeat + 1 + repeat * delayUnits;
  for (let index = 0; index < times.length; index++) times[index]! /= units;
  return { duration: duration * (repeat + 1) + repeatDelay * repeat, ease };
}

function reverseEasing(easing: (progress: number) => number) {
  return (progress: number) => 1 - easing(1 - progress);
}

/** A per-key transition (`transition.opacity`) layered over the segment's. */
function valueTransition(transition: Transition, key: string): Transition {
  const own = (transition as Record<string, unknown>)[key];
  return (
    own && typeof own === "object"
      ? { ...transition, ...own }
      : { ...transition }
  ) as Transition;
}

/** Resolves a relative `at` against the sequence's clock. */
function nextTime(
  current: number,
  at: string,
  prev: number,
  labels: Map<string, number>,
): number {
  if (at.startsWith("+") || at.startsWith("-")) {
    return Math.max(0, current + parseFloat(at));
  }
  if (at === "<") return prev;
  if (at.startsWith("<")) return Math.max(0, prev + parseFloat(at.slice(1)));
  return labelTime(at, labels) ?? current;
}

/** A label's time, or `"label+1"` offset from it. An exact label name wins. */
function labelTime(
  position: string,
  labels: Map<string, number>,
): number | undefined {
  const exact = labels.get(position);
  if (exact !== undefined) return exact;
  const [, name, offset] = /^(.+?)([+-][\d.]+)$/.exec(position) ?? [];
  const time = name === undefined ? undefined : labels.get(name);
  return time === undefined
    ? undefined
    : Math.max(0, time + parseFloat(offset!));
}
