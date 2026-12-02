/** The path the site is served under. solid-motion.rising.sh serves it at the root. */
export const base = "/";

/** The URL of a manual page. The pages live under `docs/`. */
export const pageUrl = (slug: string) => `${base}docs/${slug}`;
