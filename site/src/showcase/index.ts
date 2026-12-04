import type { Component } from "solid-js";

const components = import.meta.glob<{ default: Component }>("./*.tsx");
const sources = import.meta.glob<string>(["./*.tsx", "./*.css"], {
  query: "?raw",
  import: "default",
});

/** One example as an island: the component running, beside the files it is made of. */
export async function showcase(name: string): Promise<{ default: Component }> {
  const [frame, example, tsx, css] = await Promise.all([
    import("../playground/showcase"),
    components[`./${name}.tsx`]!(),
    sources[`./${name}.tsx`]!(),
    sources[`./${name}.css`]!(),
  ]);
  return {
    default: frame.framed(name, example.default, [
      { name: `${name}.tsx`, lang: "tsx", code: tsx },
      { name: `${name}.css`, lang: "css", code: css },
    ]),
  };
}
