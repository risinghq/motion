# Deploying the site

The [site workflow](workflows/site.yml) builds `site/` and deploys `site/dist`
to <https://solid-motion.rising.sh>. The site is a Cloudflare Worker that serves
static assets only. It runs on every push to `master` that changes the site, the
library source, the manual, the lockfile or the workflow. Run it by hand from
the Actions tab with "Run workflow".

A pull request runs the same build and skips the deploy, so a change that breaks
the site fails before it merges.

## Configuration

[`site/wrangler.jsonc`](../site/wrangler.jsonc) names the Worker
`solid-motion-site`, serves `site/dist`, and binds the custom domain
`solid-motion.rising.sh`. A path with no file answers with `404.html`.

The deploy step reads two secrets that the `risinghq` organization shares with
its public repositories:

| Secret                  | Holds                                                  |
| ----------------------- | ------------------------------------------------------ |
| `CLOUDFLARE_API_TOKEN`  | A token with Workers Scripts and Workers Routes write. |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account that owns `rising.sh`.          |

The first deploy creates the Worker and the DNS record for the custom domain.

## Build locally

```sh
bun run build:site
```

This writes `site/dist`. To look at it as the Worker serves it:

```sh
cd site
bunx vite preview --port 4173
```

Open <http://localhost:4173/>. The preview serves files only, as the Worker
does.

To deploy from a terminal, set the two variables above and run
`bun run deploy:site`.

## Base path

[`site/base.ts`](../site/base.ts) holds the path the site is served under. It is
`/`. Vite, the router, the manual's links and the browser tests all read it, so
it is the only place to change.

Manual pages live at `/docs/<page>`. The build writes two HTML files per page,
such as `site/dist/docs/variants.html` and `site/dist/docs/variants/index.html`,
plus `404.html`. The first answers the URL without a trailing slash, the second
the URL with one, so a link to a page opens directly either way.

## Fork the site

1. Change `name` and the `routes` pattern in `site/wrangler.jsonc` to your
   Worker and domain.
2. Change `repository` in `site/vite.config.ts` to the fork.
3. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets.
4. To serve under a path, set `base` in `site/base.ts` to `/<path>/`.
