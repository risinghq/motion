import { renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { folio } from "@risinghq/folio";
import solid from "@solidjs/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

import pkg from "../package.json" with { type: "json" };
import { base } from "./base.ts";

const reactFiles = /\.react\.tsx$/;
const dist = fileURLToPath(new URL("dist", import.meta.url));

/**
 * The Worker serves `dist` at the host's root, so the pages go under `dist${base}`.
 * Cloudflare reads `_headers` only at the root of `dist`, so it moves there.
 */
const servedUnderBase = (): Plugin => ({
  name: "served-under-base",
  apply: "build",
  buildStart() {
    rmSync(dist, { recursive: true, force: true });
  },
  closeBundle() {
    renameSync(join(dist, base, "_headers"), join(dist, "_headers"));
  },
});

export default defineConfig(({ mode }) => ({
  base,
  // `--mode perf` keeps the minified code users get and adds source maps, so a
  // profile resolves to the original files. The deployed site ships no maps.
  build: { outDir: join(dist, base), sourcemap: mode === "perf" },
  plugins: [
    servedUnderBase(),
    folio({
      title: "solid-motion",
      version: pkg.version,
      url: pkg.homepage,
      description:
        "Animation primitives for Solid 2. Run every example, change its values, and compare it with motion/react.",
      docs: "../docs",
      logo: "logo.svg",
      npm: pkg.name,
      repository: "https://github.com/risinghq/motion",
      islands: "src/islands.ts",
      nav: [{ text: "Showcase", href: "showcase.md" }],
    }),
    solid({ exclude: reactFiles }),
    react({ include: reactFiles }),
  ],
  resolve: {
    alias: {
      "@risinghq/solid-motion": fileURLToPath(
        new URL("../src/index.tsx", import.meta.url),
      ),
    },
  },
  server: { fs: { allow: [".."] } },
}));
