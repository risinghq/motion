/** @jsxImportSource react */
import { useAnimate } from "motion/react";
import { useEffect } from "react";

import { steps, type OverlapParams } from "./sequence-at.config";

export default function Overlap({ p }: { p: OverlapParams }) {
  const [scope, animate] = useAnimate();
  useEffect(() => {
    const controls = animate(steps(p));
    return () => controls.stop();
  }, [animate, p]);
  return (
    <div className="dots" ref={scope}>
      <span className="dot a" data-probe />
      <span className="dot b" data-probe />
      <span className="dot c" data-probe />
    </div>
  );
}
