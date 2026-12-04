# Manual

Read the basics in order. Every later page builds only on the pages before it.

## Basics

1. [Getting started](getting-started.md): install the package and animate an
   element.
2. [Animating elements](animating-elements.md): `motion.*`, targets, layers,
   callbacks, animation controls.
3. [Variants](variants.md): named targets, stagger and ordering.
4. [Gestures](gestures.md): hover, tap, focus, pan and in-view states, and
   `createInView`.
5. [Motion values](motion-values.md): `createMotionValue`, `createTransform`,
   `createVelocity`, `createTime` and `createWillChange`.

## Effects

6. [Presence](presence.md): exit animations with `AnimatePresence` and
   `AnimatePresenceList`.
7. [Layout](layout.md): `layout`, `layoutId` and `LayoutGroup`.
8. [Drag](drag.md): `drag`, constraints, momentum and `createDragControls`.
9. [Reorder](reorder.md): `Reorder.Group` and `Reorder.Item`.
10. [Scroll](scroll.md): `createScroll` and offsets.
11. [SVG](svg.md): geometry and path drawing.

## More control

12. [Configuration](configuration.md): `MotionConfig`, reduced motion and
    `useReducedMotion`.
13. [createAnimate](create-animate.md): animate elements you do not render.
14. [createMotion and custom components](create-motion.md): animate an element
    you render yourself.

## Project

15. [Compare with motion/react](compare.md): larger examples side by side, a
    benchmark, and what differs in the code.
16. [Architecture](architecture.md): how a prop becomes an animation, and what
    runs off the main thread.
17. [Contributing](../.github/contributing.md): run the checks, add a demo and
    write a test.

The [showcase](showcase.md) has complete components to copy, each with its code.
