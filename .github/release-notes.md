@risinghq/solid-motion 0.0.5 is out.

It moves to motion-dom 15. Layout animations now write `translate()` instead
of `translate3d()`, and an element gets `will-change: transform` only while its
layout animation runs. A test that reads an element's inline `transform` during
a layout animation may need the new form.

## Known problems

- A spring inside a sequence step becomes an easing curve.
- `transition.path` does not apply inside a sequence.

## What to do

Upgrade. Nothing in the API changed. Report problems at
https://github.com/risinghq/motion/issues.
