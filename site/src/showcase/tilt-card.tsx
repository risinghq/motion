import {
  createMotionTemplate,
  createMotionValue,
  createTransform,
  motion,
} from "@risinghq/solid-motion";

import "./tilt-card.css";

const spring = { type: "spring", stiffness: 220, damping: 18 } as const;

export default function TiltCard() {
  // The pointer over the card, from 0 to 1. 0.5 is the centre.
  const pointerX = createMotionValue(0.5);
  const pointerY = createMotionValue(0.5);
  const x = createMotionValue(pointerX, spring);
  const y = createMotionValue(pointerY, spring);

  const rotateX = createTransform(y, [0, 1], [16, -16]);
  const rotateY = createTransform(x, [0, 1], [-16, 16]);
  const left = createTransform(x, [0, 1], [0, 100]);
  const top = createTransform(y, [0, 1], [0, 100]);
  const glare = createMotionTemplate`radial-gradient(circle at ${left}% ${top}%, rgb(255 255 255 / 0.4), transparent 60%)`;

  return (
    <div
      class="tilt"
      onPointerMove={(event) => {
        const box = event.currentTarget.getBoundingClientRect();
        pointerX.set((event.clientX - box.left) / box.width);
        pointerY.set((event.clientY - box.top) / box.height);
      }}
      onPointerLeave={() => {
        pointerX.set(0.5);
        pointerY.set(0.5);
      }}
    >
      <motion.div
        class="tilt-card"
        style={{ rotateX, rotateY, transformPerspective: 800 }}
      >
        <motion.div class="tilt-glare" style={{ background: glare }} />
        <span>Boarding pass</span>
        <strong>LIM → CUZ</strong>
        <span>Seat 14A</span>
      </motion.div>
    </div>
  );
}
