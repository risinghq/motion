import { showcase } from "./showcase";

import "./styles.css";

/**
 * The islands a page can mount. A `<!-- island NAME -->` marker in `docs/`
 * mounts the demo, and `docs/index.md` mounts `hero`.
 */
export default {
  "animate-value": () => import("./demos/animate-value"),
  "app-grid": () => showcase("app-grid"),
  bench: () => import("./pages/bench"),
  "card-stack": () => showcase("card-stack"),
  cards: () => import("./demos/cards"),
  config: () => import("./demos/config"),
  drag: () => import("./demos/drag"),
  draw: () => import("./demos/draw"),
  entrance: () => import("./demos/entrance"),
  "filter-grid": () => showcase("filter-grid"),
  follow: () => import("./demos/follow"),
  hero: () => import("./pages/hero"),
  "hold-to-delete": () => showcase("hold-to-delete"),
  "hover-tap": () => import("./demos/hover-tap"),
  keyframes: () => import("./demos/keyframes"),
  path: () => import("./demos/path"),
  presence: () => import("./demos/presence"),
  reorder: () => import("./demos/reorder"),
  "resizing-panel": () => showcase("resizing-panel"),
  rows: () => import("./demos/rows"),
  "scroll-progress": () => import("./demos/scroll-progress"),
  "scroll-words": () => showcase("scroll-words"),
  sequence: () => import("./demos/sequence"),
  "sequence-at": () => import("./demos/sequence-at"),
  stack: () => import("./demos/stack"),
  stagger: () => import("./demos/stagger"),
  "swipe-actions": () => showcase("swipe-actions"),
  switch: () => import("./demos/switch"),
  tabs: () => import("./demos/tabs"),
  "tilt-card": () => showcase("tilt-card"),
};
