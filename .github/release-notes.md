@risinghq/solid-motion 0.0.1 is out.

This is the first release under the new name. The package was
`@totallynotdavid/solid-motion`, whose last release was 0.1.2. The repository is
now https://github.com/risinghq/motion, and the manual is at
https://opensource.rising.sh/solid-motion/.

It targets the stable Solid 2 releases: `solid-js` and `@solidjs/web` 2.0.4.
Both stay peer dependencies, so an app loads one copy of Solid. npm, pnpm and
bun install them when the app does not have them yet.

Values that the browser can run on its own now animate with the Web Animations
API, off the main thread: opacity, transforms, filters and clip paths, springs
included. The manual's architecture page lists what still runs in JavaScript.

A child of a variant scope now registers with its parent when it is created, not
in its ref. Solid 2 no longer runs a ref's cleanup there, so a removed child
could stay registered.

Stagger order is sorted once per task instead of once per child.

The package depends on `motion-dom` `^14.14.0`.

## Known problems

None known.

## What to do

Replace the old package:

```sh
npm uninstall @totallynotdavid/solid-motion
npm install @risinghq/solid-motion
```

Then change the imports from `@totallynotdavid/solid-motion` to
`@risinghq/solid-motion`. The API is the same. Report problems at
https://github.com/risinghq/motion/issues.
