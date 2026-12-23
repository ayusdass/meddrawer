"use client";

import { useState } from "react";
import { Camera, STEPS } from "./Camera";

export function HowItWorks({ onScan }: { onScan: () => void }) {
  const [step, setStep] = useState(0);
  const last = step === STEPS.length - 1;
  return (
    <>
      <Camera step={step} />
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
