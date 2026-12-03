@risinghq/solid-motion 0.0.3 is out.

It makes elements cheaper to create and changes no API.

Each `motion` element now watches its gesture, pan and drag props with one
effect. It used three before. An element without `layout` also drops the effect
that watched `layoutDependency`.

The rest is the documentation site. The manual now covers only what you need to
use the package, and you can search it.

## Known problems

- A spring inside a sequence step becomes an easing curve.
- `transition.path` does not apply inside a sequence.

## What to do

Upgrade when it suits you. Report problems at
https://github.com/risinghq/motion/issues.
