"use client";

import { useEffect, useRef } from "react";
import { onScrollFrame, prefersStill } from "@/lib/motion";
import { Strip } from "./Strip";

const STEPS = [
  {
    title: "Photograph the medicine",
    text: "A strip, tube or bottle. Shiny, bent or half used is fine. The full photo is read once and not kept.",
  },
  {
    title: "Confirm the name",
    text: "Many medicine names differ by a letter. You see the closest matches to the name we read, and nothing is explained until you choose.",
  },
  {
    title: "Read what it is for",
    text: "Uses, side effects, warnings, and whether it is usually taken before or after food. If we are not sure, we say so.",
  },
];

/** The three steps, played by scrolling the page. */
export function Story() {
  const stepsRef = useRef<HTMLOListElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const steps = [...stepsRef.current!.children];
    const camera = cameraRef.current!;
    const still = prefersStill();
    return onScrollFrame(() => {
      const line = innerHeight * (innerWidth < 761 ? 0.72 : 0.55);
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
            <div className="cam" ref={cameraRef} data-s="0" aria-hidden="true">
              <Strip />
              <div className="beam" />
              <div className="tag t1 glass">
                <b>Paracetamol 650 mg</b>Is this the name on yours?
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
