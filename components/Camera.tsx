import type { Ref } from "react";
import { Strip } from "./Strip";

export const STEPS = [
  {
    title: "Photograph the strip",
    text: "Shiny, bent or half used is fine. The full photo is read once and not kept.",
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

/** The picture that goes with the steps. The page's story moves it on through `ref` as it scrolls. */
export function Camera({ step = 0, ref }: { step?: number; ref?: Ref<HTMLDivElement> }) {
  return (
    <div className="cam" ref={ref} data-s={step} aria-hidden="true">
      <Strip />
      <div className="beam" />
      <div className="tag t1 glass">
        <b>Paracetamol 650 mg</b>Is this the name on your strip?
      </div>
      <div className="tag t2 glass">
        <b>For fever and pain</b>Usually taken before or after food
      </div>
    </div>
  );
}
