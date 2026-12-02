# Deploying the site

The [site workflow](workflows/site.yml) builds `site/` and deploys `site/dist`
to <https://opensource.rising.sh/solid-motion/>. The site is a Cloudflare Worker
that serves static assets only. It runs on every push to `master` that changes
the site, the library source, the manual, the lockfile or the workflow. Run it
by hand from the Actions tab with "Run workflow".

A pull request runs the same build and skips the deploy, so a change that breaks
the site fails before it merges.

## Configuration

opensource.rising.sh hosts every risinghq package, each under its own path. The
host itself belongs to the `rising-opensource` Worker, which serves the package
index from the `risinghq/rising.sh` repository.

[`site/wrangler.jsonc`](../site/wrangler.jsonc) names this Worker
`solid-motion-site` and gives it the route `opensource.rising.sh/solid-motion*`.
On one host a route takes precedence over a custom domain, so requests under
that path reach this Worker and every other path stays with the index. A path
with no file answers with `/solid-motion/404.html`.

The deploy step reads two secrets that the `risinghq` organization shares with
its public repositories:

| Secret                  | Holds                                                  |
| ----------------------- | ------------------------------------------------------ |
| `CLOUDFLARE_API_TOKEN`  | A token with Workers Scripts and Workers Routes write. |
| `CLOUDFLARE_ACCOUNT_ID` | The Cloudflare account that owns `rising.sh`.          |

## Build locally

```sh
bun run build:site
```

This writes the pages to `site/dist/solid-motion/` and `_headers` to
`site/dist/`, the layout the Worker serves. To look at it:

```sh
cd site
bunx vite preview --port 4173
```

Open <http://localhost:4173/solid-motion/>. The preview serves files only, as
the Worker does.

To deploy from a terminal, set the two variables above and run
`bun run deploy:site`.

## Base path

[`site/base.ts`](../site/base.ts) holds the path the site is served under,
`/solid-motion/`. Vite, the build layout, the router, the manual's links and the
browser tests all read it. Change it together with the route in
`site/wrangler.jsonc`.

Manual pages live at `<base>docs/<page>`. The build writes two HTML files per
page, such as `docs/variants.html` and `docs/variants/index.html`, plus
`404.html`. The first answers the URL without a trailing slash, the second the
URL with one, so a link to a page opens directly either way.

## Fork the site

1. Change `name` and the `routes` pattern in `site/wrangler.jsonc` to your
   Worker and host. For a host of its own, use
   `{ "pattern": "docs.example.com", "custom_domain": true }`.
2. Set `base` in `site/base.ts` to the path, or to `/` for a host of its own.
3. Change `repository` in `site/vite.config.ts` to the fork.
4. Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets.
