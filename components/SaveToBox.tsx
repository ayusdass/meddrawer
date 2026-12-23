"use client";

import Link from "next/link";
import { useState } from "react";
import type { Match } from "@/lib/match";
import { useAccount } from "./Account";
import { useScanPopup } from "./ScanPopup";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() - 3 + i));

type Props = { match: Match; expiry: string | null; photo: Blob | null };

export function SaveToBox({ match, expiry: printed, photo }: Props) {
  const { signIn, box, save } = useAccount();
  const popup = useScanPopup();
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!signIn) return null;

  const expiry = printed ?? (month && year ? `${year}-${month}` : null);
  const half = !printed && Boolean(month) !== Boolean(year);
  const saved = box.some((item) => item.medicine.id === match.id && item.expiry === expiry);

  return (
    <div className="salt">
      {!printed && (
        <fieldset className="when">
          <legend>When does it expire? Look for EXP on the strip. Leave it empty if you cannot find it.</legend>
          <select aria-label="Expiry month" value={month} onChange={(event) => setMonth(event.target.value)}>
            <option value="">Month</option>
            {MONTHS.map((name, i) => (
              <option key={name} value={String(i + 1).padStart(2, "0")}>
                {name}
              </option>
            ))}
          </select>
          <select aria-label="Expiry year" value={year} onChange={(event) => setYear(event.target.value)}>
            <option value="">Year</option>
            {YEARS.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </fieldset>
      )}
      <button
        className="btn"
        type="button"
        disabled={saved || busy || half}
        onClick={async () => {
          setBusy(true);
          setError(await save({ medicineId: match.id, expiry, photo }));
          setBusy(false);
        }}
      >
        {saved ? "Saved in your box" : "Save to my box"}
      </button>
      {saved && (
        <Link className="btn line" href="/box" onClick={() => popup(false)}>
          Open my box
        </Link>
      )}
      {error && (
        <p className="note alert" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
