/** The counts the benchmark offers. */
export const counts = [100, 250, 500, 1000, 2000] as const;

/**
 * What every element runs: a looping move and turn. Both libraries get the
 * same targets and the same transition.
 */
export const workload = {
  animate: { x: [0, 28], rotate: [0, 90] },
  transition: (index: number) => ({
    duration: 0.8,
    repeat: Infinity,
    repeatType: "reverse" as const,
    ease: "easeInOut" as const,
    delay: (index % 16) * 0.05,
  }),
};

/** Builds the indices `0..count-1`. */
export function range(count: number): number[] {
  return Array.from({ length: count }, (_, index) => index);
}

export interface Frames {
  fps: number;
  p95: number;
  longest: number;
}

/** Records the gap between animation frames for `ms` milliseconds. */
export function sampleFrames(ms: number): Promise<Frames> {
  return new Promise((resolve) => {
    const gaps: number[] = [];
    let start = 0;
    let previous = 0;
    const tick = (now: number) => {
      if (start === 0) start = now;
      else gaps.push(now - previous);
      previous = now;
      if (now - start < ms) requestAnimationFrame(tick);
      else {
        const sorted = [...gaps].sort((a, b) => a - b);
        resolve({
          fps: (gaps.length * 1000) / (now - start),
          p95: sorted[Math.floor(sorted.length * 0.95)] ?? 0,
          longest: sorted.at(-1) ?? 0,
        });
      }
    };
    requestAnimationFrame(tick);
  });
}
