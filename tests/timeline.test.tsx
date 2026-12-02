import { render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";

import {
  arc,
  createAnimate,
  createMotionValue,
  motion,
  type AnimateFunction,
  type AnimateScope,
} from "../src";
import { advance, settled, useFakeClock } from "./clock";

useFakeClock();
afterEach(() => document.body.replaceChildren());

const linear = { duration: 0.2, ease: "linear" } as const;

function readTranslate(element: HTMLElement, axis: "X" | "Y"): number {
  const match = new RegExp(`translate${axis}\\((-?[\\d.]+)px\\)`).exec(
    element.style.transform,
  );
  return match ? Number(match[1]) : 0;
}

function mountScope(children: () => unknown = () => null) {
  let scope!: AnimateScope;
  let animate!: AnimateFunction;
  const { container } = render(() => {
    [scope, animate] = createAnimate();
    return (
      <div ref={scope}>
        <span class="a" style={{ opacity: "0" }} />
        <span class="b" style={{ opacity: "0" }} />
        {children() as never}
      </div>
    );
  });
  const a = container.querySelector(".a") as HTMLElement;
  const b = container.querySelector(".b") as HTMLElement;
  return { animate: () => animate, scope: () => scope, a, b };
}

describe("sequence timing", () => {
  it('starts a segment with the previous one when `at` is "<"', async () => {
    const { animate, a, b } = mountScope();

    animate()([
      [".a", { opacity: 1 }, linear],
      [".b", { opacity: 1 }, { ...linear, at: "<" }],
    ]);

    await advance(110);
    const aOpacity = Number(a.style.opacity);
    const bOpacity = Number(b.style.opacity);
    expect(aOpacity).toBeGreaterThan(0.2);
    expect(bOpacity).toBeCloseTo(aOpacity, 1);
  });

  it("places a segment at a label and at an absolute time", async () => {
    const { animate, a, b } = mountScope();

    // `.a` fades in over 0.2 s from the label at 0.1 s; `.b` waits for 0.3 s.
    const controls = animate()([
      { name: "late", at: 0.1 },
      [".a", { opacity: 1 }, { ...linear, at: "late" }],
      [".b", { opacity: 1 }, { ...linear, at: 0.3 }],
    ]);

    await advance(80);
    expect(Number(a.style.opacity || 0)).toBe(0);

    await advance(120);
    expect(Number(a.style.opacity)).toBeGreaterThan(0);
    expect(Number(b.style.opacity || 0)).toBe(0);

    await settled(controls.finished);
    expect(a.style.opacity).toBe("1");
    expect(b.style.opacity).toBe("1");
  });

  it("runs one value through every segment that names it", async () => {
    const { animate, a } = mountScope();

    const controls = animate()([
      [".a", { opacity: 1 }, linear],
      [".a", { opacity: 0.25, transitionEnd: { display: "none" } }, linear],
    ]);

    await advance(210);
    expect(Number(a.style.opacity)).toBeGreaterThan(0.9);

    await settled(controls.finished);
    await advance(20);
    expect(a.style.opacity).toBe("0.25");
    expect(a.style.display).toBe("none");
  });

  it("animates a MotionValue as one of the segments", async () => {
    const { animate, a } = mountScope();
    const progress = createMotionValue(0);

    const controls = animate()([
      [".a", { opacity: 1 }, linear],
      [progress, 100, linear],
    ]);

    await advance(110);
    expect(progress.get()).toBe(0);
    expect(Number(a.style.opacity)).toBeGreaterThan(0);

    await settled(controls.finished);
    expect(progress.get()).toBe(100);
  });
});

describe("value animations", () => {
  it("animates a number and reports each frame", async () => {
    const { animate } = mountScope();
    const seen: number[] = [];

    const controls = animate()(0, 100, {
      ...linear,
      onUpdate: (latest) => seen.push(latest),
    });
    await settled(controls.finished);

    expect(seen.length).toBeGreaterThan(3);
    expect(seen.some((value) => value > 0 && value < 100)).toBe(true);
    expect(seen.at(-1)).toBe(100);
  });

  it("settles an earlier call on a MotionValue when a later one takes it", async () => {
    const { animate } = mountScope();
    const value = createMotionValue(0);

    const first = animate()(value, 100, linear);
    await advance(50);
    const second = animate()(value, -50, linear);

    let firstSettled = false;
    void first.finished.then(() => (firstSettled = true));
    await advance(20);
    expect(firstSettled).toBe(true);

    await settled(second.finished);
    expect(value.get()).toBe(-50);
  });
});

describe("transition.path", () => {
  const along = { path: arc(), duration: 0.4, ease: "linear" } as const;

  it("moves x and y along a curve instead of a straight line", async () => {
    const { animate, a } = mountScope();

    const controls = animate()(a, { x: 100, y: 0, transition: along });

    await advance(200);
    expect(readTranslate(a, "X")).toBeGreaterThan(20);
    expect(Math.abs(readTranslate(a, "Y"))).toBeGreaterThan(10);

    await settled(controls.finished);
    expect(readTranslate(a, "X")).toBe(100);
    expect(readTranslate(a, "Y")).toBe(0);
  });

  it("gives way to a later animation on x and settles", async () => {
    const { animate, a } = mountScope();

    const first = animate()(a, { x: 100, y: 0, transition: along });
    await advance(200);
    const second = animate()(a, { x: 0, transition: linear });

    let firstSettled = false;
    void first.finished.then(() => (firstSettled = true));
    await advance(20);
    expect(firstSettled).toBe(true);

    // The path no longer writes y once it has been taken over.
    const y = readTranslate(a, "Y");
    await settled(second.finished);
    expect(readTranslate(a, "Y")).toBe(y);
    expect(readTranslate(a, "X")).toBe(0);
  });

  it("curves a motion component's move between targets", async () => {
    const [x, setX] = createSignal(0);
    const { container } = render(() => (
      <motion.div animate={{ x: x(), y: 0 }} transition={along} />
    ));
    const element = container.firstElementChild as HTMLElement;
    await advance(20);

    setX(100);
    flush();
    await advance(200);
    expect(readTranslate(element, "X")).toBeGreaterThan(20);
    expect(Math.abs(readTranslate(element, "Y"))).toBeGreaterThan(10);

    await advance(400);
    expect(readTranslate(element, "X")).toBe(100);
    expect(readTranslate(element, "Y")).toBe(0);
  });
});
