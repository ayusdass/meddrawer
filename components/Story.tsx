"use client";

import { useEffect, useRef } from "react";
import { onScrollFrame, prefersStill } from "@/lib/motion";
import { Camera, STEPS } from "./Camera";

/** The three steps, played by scrolling the page. */
export function Story() {
  const stepsRef = useRef<HTMLOListElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const steps = [...stepsRef.current!.children];
    const camera = cameraRef.current!;
    const still = prefersStill();
    return onScrollFrame(() => {
      const line = innerHeight * (innerWidth < 761 ? 0.78 : 0.55);
      const current = steps.findLastIndex(
        (step, i) => step.getBoundingClientRect().top < line - (i ? 40 : 0),
      );
      camera.dataset.s = String(Math.max(0, current));
      const first = steps[0].getBoundingClientRect();
      const progress = (innerHeight * 0.75 - first.top) / first.height;
      camera.style.setProperty("--p", String(still ? 0.6 : Math.min(1, Math.max(0, progress))));
    });
  }, []);

  return (
    <section className="how" id="how">
      <div className="wrap">
        <h2>Three steps, and you check the middle one</h2>
        <div className="story">
          <ol className="steps" ref={stepsRef}>
            {STEPS.map(({ title, text }) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <div className="view">
            <Camera ref={cameraRef} />
          </div>
        </div>
      </div>
    </section>
  );
}
