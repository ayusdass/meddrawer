"use client";

import { useState, type CSSProperties } from "react";
import { Strip } from "./Strip";

const STEPS = [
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

export function HowItWorks({ onScan }: { onScan: () => void }) {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  return (
    <>
      <div className="cam" data-s={step} style={{ "--p": 0.6 } as CSSProperties} aria-hidden="true">
        <Strip />
        <div className="beam" />
        <div className="tag t1 glass">
          <b>Paracetamol 650 mg</b>Is this the name on your strip?
        </div>
        <div className="tag t2 glass">
          <b>For fever and pain</b>Usually taken before or after food
        </div>
      </div>
      <div className="step" aria-live="polite">
        <p>
          Step {step + 1} of {STEPS.length}
        </p>
        <h3>{STEPS[step].title}</h3>
        <p>{STEPS[step].text}</p>
      </div>
      <div className="acts">
        {step > 0 && (
          <button className="btn line" type="button" onClick={() => setStep(step - 1)}>
            Back
          </button>
        )}
        <button className="btn sun" type="button" onClick={last ? onScan : () => setStep(step + 1)}>
          {last ? "Try a scan" : "Next"}
        </button>
      </div>
    </>
  );
}
