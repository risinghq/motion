/** The path the site is served under on opensource.rising.sh, which hosts every risinghq package. */
export const base = "/solid-motion/";

/** The URL of a manual page. The pages live under `docs/`. */
export const pageUrl = (slug: string) => `${base}docs/${slug}`;
