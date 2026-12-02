@risinghq/solid-motion 0.0.2 is out.

This release adds three features that `motion/react` has and solid-motion did
not.

`transition.path` moves `x` and `y` along a curve. `arc()` makes the curve, with
`strength`, `peak`, `direction` and `rotate`. Create one `arc()` per element: it
remembers which side it bent to.

```tsx
<motion.div animate={{ x: 200, y: -60 }} transition={{ path: arc() }} />
```

The `animate` from `createAnimate` takes a number or a `MotionValue`.
`animate(0, 100, { onUpdate })` calls `onUpdate` on every frame.
`animate(value, 1)` drives a motion value, and a later call on the same value
takes over.

A sequence step takes `at` to move its start: a time, `"+0.5"` or `"-0.2"` from
the previous step's end, `"<"` for the previous step's start, or a label.
Labels, `{ name, at }` and nested `{ sequence, at }` work as in `motion/react`.
A sequence runs one animation per value, however many steps name it.

## Known problems

- A spring inside a sequence step becomes an easing curve.
- `transition.path` does not apply inside a sequence.

## What to do

Nothing. The release only adds API. Report problems at
https://github.com/risinghq/motion/issues.
