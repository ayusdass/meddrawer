"use client";

import { useState } from "react";
import type { Match } from "@/lib/match";
import { Dialog } from "./Dialog";
import { Result, type Details } from "./Result";
import { useScanPopup } from "./ScanPopup";

/** A finished result, for visitors who have no medicine beside them. It uses no scan. */
export function Example({ match, details }: { match: Match; details: Details }) {
  const [open, setOpen] = useState(false);
  const scan = useScanPopup();
  return (
    <>
      <button className="btn line" type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        See an example
      </button>
      {open && (
        <Dialog title={match.brand} className="about" onClose={() => setOpen(false)}>
          <p>An example of what you see after a scan.</p>
          <Result match={match} expiry={null} details={details} />
          <button
            className="btn"
            type="button"
            onClick={() => {
              setOpen(false);
              scan(true);
            }}
          >
            Try it with your medicine
          </button>
        </Dialog>
      )}
    </>
  );
}
