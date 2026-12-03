# solid-motion

Animation for [Solid](https://www.solidjs.com) 2, built on
[`motion-dom`](https://motion.dev), the core of Motion.

```tsx
<motion.div
  initial={{ opacity: 0, y: 20 }}
  animate={{ opacity: 1, y: 0 }}
  transition={{ duration: 0.2 }}
/>
```

## Install

```sh
npm install @risinghq/solid-motion
```

It needs Solid 2. [Getting started](docs/getting-started.md) has the Vite and
TypeScript setup and a first animation.

## Features

- `initial`, `animate` and `exit` targets, with keyframes and `"auto"` sizes
- Variants, with stagger and parent-child ordering
- Hover, tap, focus, pan and in-view states, with callbacks
- Drag with constraints, momentum and drag controls, and `Reorder` lists
- Animation controls for starting an animation from an event handler
- Exit animations with `AnimatePresence`, including `popLayout`
- Layout and shared-layout animations, with `LayoutGroup`
- Motion values, derived values, scroll-linked values and velocity
- SVG geometry and path drawing
- Reduced-motion support and a switch that turns all animation off
- Server rendering: the first paint is in the HTML
- `animate()` for elements you do not render yourself

## Manual

The [manual](docs/README.md) has one page per part of the API.

The [documentation site](https://opensource.rising.sh/solid-motion/) renders the
manual. Each example runs next to its `motion/react` equivalent and has controls
for its values.

To work on the package, see [contributing](.github/contributing.md).

## License

[MIT](LICENSE)
