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

`solid-js` and `@solidjs/web` are peer dependencies, and both must be version 2.
A Solid app already has them, and npm, pnpm and bun install missing peers on
their own. They stay peers so that an app loads one copy of Solid.

The package ships TSX source, so your build must compile Solid JSX inside
`node_modules`. `@solidjs/vite-plugin` does this:

```ts
// vite.config.ts
import solid from "@solidjs/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [solid()] });
```

For TypeScript, set `"jsx": "preserve"` and `"jsxImportSource": "@solidjs/web"`
in `tsconfig.json`.

## Get started

```tsx
import { motion } from "@risinghq/solid-motion";
import { render } from "@solidjs/web";
import { createSignal } from "solid-js";

function App() {
  const [open, setOpen] = createSignal(true);

  return (
    <>
      <button onClick={() => setOpen((value) => !value)}>Toggle</button>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: open() ? 1 : 0.2, y: 0 }}
        transition={{ duration: 0.2 }}
      >
        Fades and slides in on mount
      </motion.div>
    </>
  );
}

render(() => <App />, document.getElementById("root")!);
```

The element starts at `initial`, animates to `animate` on mount, and animates
again each time a signal read inside `animate` changes.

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

The [manual](docs/README.md) has one page per part of the API. Start with
[Animating elements](docs/animating-elements.md).

The [documentation site](https://opensource.rising.sh/solid-motion/) renders the
manual. Each example runs next to its `motion/react` equivalent and has controls
for its values.

To work on the package, see [contributing](.github/contributing.md).

## License

[MIT](LICENSE)
