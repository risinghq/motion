@risinghq/solid-motion 0.0.4 is out.

It fixes a crash that stopped every animation on the page. Upgrade if you use
`layout` or `layoutId` inside a `Show`.

Removing such an element read its props again. When those props came from the
`Show`, the read threw `Stale read from <Show>`, and nothing on the page
animated until a reload.

Corners and shadows now keep their shape while an element changes size. Set
`border-radius` in pixels and `box-shadow` through `style`, `initial` or
`animate`. The ones in a stylesheet still stretch until the element settles.

The manual has a new page of
[larger examples](https://opensource.rising.sh/solid-motion/docs/showcase), each
with the code to copy.

## Known problems

- A spring inside a sequence step becomes an easing curve.
- `transition.path` does not apply inside a sequence.

## What to do

Upgrade. Nothing in the API changed. Report problems at
https://github.com/risinghq/motion/issues.
