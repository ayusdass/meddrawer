"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { onScrollFrame, prefersStill } from "@/lib/motion";

type Props = { depth: number; angle: number; fill: string; style: CSSProperties };

/** A decorative pill that drifts at its own depth as the page scrolls. */
export function Pill({ depth, angle, fill, style }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersStill()) return;
    const pill = ref.current!;
    return onScrollFrame(() => {
      const section = pill.parentElement!.getBoundingClientRect();
      if (section.bottom < -200 || section.top > innerHeight + 200) return;
      const shift = -section.top * depth;
      pill.style.transform = `translateY(${shift}px) rotate(${shift * 0.12}deg)`;
    });
  }, [depth]);

  return (
    <div className="pill" ref={ref} style={style} aria-hidden="true">
      <i style={{ rotate: `${angle}deg`, background: fill }} />
    </div>
  );
}
