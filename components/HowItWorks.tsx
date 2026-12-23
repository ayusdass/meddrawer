"use client";

import { useEffect, useRef } from "react";
import { onScrollFrame, prefersStill } from "@/lib/motion";
import { Strip } from "./Strip";

export function HowItWorks() {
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
            <li>
              <h3>Photograph the strip</h3>
              <p>Shiny, bent or half used is fine. The photo is read once, and we do not keep it.</p>
            </li>
            <li>
              <h3>Confirm the name</h3>
              <p>
                Many medicine names differ by a letter. You see the closest matches to the name we
                read, and nothing is explained until you choose.
              </p>
            </li>
            <li>
              <h3>Read what it is for</h3>
              <p>
                Uses, side effects, warnings, and whether it is usually taken before or after food.
                If we are not sure, we say so.
              </p>
            </li>
          </ol>
          <div className="view" aria-hidden="true">
            <div className="cam" ref={cameraRef} data-s="0">
              <Strip />
              <div className="beam" />
              <div className="tag t1 glass">
                <b>Paracetamol 650 mg</b>Is this the name on your strip?
              </div>
              <div className="tag t2 glass">
                <b>For fever and pain</b>Usually taken before or after food
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
