"use client";

import { useEffect, useRef } from "react";
import { prefersStill } from "@/lib/motion";
import { Strip } from "./Strip";

const ZOOM = 1.55;
const TILT = (7 * Math.PI) / 180; // matches the rotate on .stage
const REST = { x: 0.3, y: 0.48 };

/** A glass lens over the strip. It is a scaled copy, not a blur, so cheap phones stay smooth. */
export function Lens() {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current!;
    const lens = stage.querySelector<HTMLElement>(".lens")!;
    const inner = lens.firstElementChild as HTMLElement;
    const still = prefersStill();
    const at = { ...REST };
    const target = { ...REST };
    let frame = 0;

    const place = () => {
      const x = at.x * stage.offsetWidth;
      const y = at.y * stage.offsetHeight;
      const r = lens.offsetWidth / 2;
      inner.style.width = `${stage.offsetWidth}px`;
      lens.style.transform = `translate(${x - r}px,${y - r}px)`;
      inner.style.transform = `translate(${r - x * ZOOM}px,${r - y * ZOOM}px) scale(${ZOOM})`;
    };
    const glide = () => {
      at.x += (target.x - at.x) * 0.16;
      at.y += (target.y - at.y) * 0.16;
      place();
      const moving = Math.abs(target.x - at.x) + Math.abs(target.y - at.y) > 0.001;
      frame = moving ? requestAnimationFrame(glide) : 0;
    };

    const start = performance.now();
    let introducing = !still;
    const introduce = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 2600));
      const eased = 1 - (1 - t) ** 3;
      at.x = 0.86 - 0.56 * eased;
      at.y = 0.2 + 0.28 * eased + Math.sin(eased * Math.PI) * 0.22;
      place();
      introducing = t < 1;
      frame = introducing ? requestAnimationFrame(introduce) : 0;
    };

    const follow = (event: PointerEvent) => {
      const box = stage.getBoundingClientRect();
      const dx = event.clientX - box.left - box.width / 2;
      const dy = event.clientY - box.top - box.height / 2;
      const within = (n: number) => Math.min(1, Math.max(0, n));
      target.x = within(0.5 + (dx * Math.cos(TILT) - dy * Math.sin(TILT)) / stage.offsetWidth);
      target.y = within(0.5 + (dx * Math.sin(TILT) + dy * Math.cos(TILT)) / stage.offsetHeight);
      if (introducing) {
        introducing = false;
        cancelAnimationFrame(frame);
        frame = 0;
      }
      if (still) {
        Object.assign(at, target);
        place();
      } else frame ||= requestAnimationFrame(glide);
    };

    place();
    if (introducing) frame = requestAnimationFrame(introduce);
    stage.addEventListener("pointermove", follow);
    const resized = new ResizeObserver(place);
    resized.observe(stage);
    return () => {
      cancelAnimationFrame(frame);
      stage.removeEventListener("pointermove", follow);
      resized.disconnect();
    };
  }, []);

  return (
    <div className="stage" ref={stageRef} aria-hidden="true">
      <Strip />
      <div className="lens">
        <div className="in">
          <Strip />
        </div>
      </div>
    </div>
  );
}
