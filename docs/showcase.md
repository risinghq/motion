---
layout: wide
---

# Showcase

Larger examples that combine several features. Each one runs on the page, with
the files it is made of beside it. Copy both files into your project to use one.

## Resizing panel

A panel that changes size with its content. [`layout`](layout.md) animates the
box, and [`AnimatePresence`](presence.md) with `mode="popLayout"` crosses one
view into the next.

<!-- island resizing-panel -->

## Card stack

Throw the top card to the side and it goes to the back. The
[drag](drag.md#props) reports the speed of the release, so a short quick flick
counts as much as a long pull.

<!-- island card-stack -->

## App grid

Drag the grid in any direction. Every icon takes its size from its distance to
the centre, through a [derived value](motion-values.md#derived-values).

<!-- island app-grid -->

## Swipe actions

Swipe a message to the left to reveal the button behind it.
[`dragTransition`](drag.md#release) settles the message open or closed, and the
rows below move up when one is deleted.

<!-- island swipe-actions -->

## Filter grid

Pick a filter. The pictures that stay move to their new place while the others
leave, and the highlight moves between the buttons with a shared
[`layoutId`](layout.md#layoutid).

<!-- island filter-grid -->

## Hold to delete

Hold the button until it fills. Let go early and it empties again.
[`onTapStart` and `onTapCancel`](gestures.md) drive the fill, and the check is
[drawn](svg.md) at the end.

<!-- island hold-to-delete -->

## Tilt card

Move the pointer over the card. Two [springs](motion-values.md) follow the
pointer, and the tilt and the glare are both derived from them.

<!-- island tilt-card -->

## Scroll words

Scroll inside the box. [`createScroll`](scroll.md) gives the progress, and each
word maps its own part of it to an opacity.

<!-- island scroll-words -->
