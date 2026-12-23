"use client";

import Link from "next/link";
import { useState } from "react";
import type { Match } from "@/lib/match";
import { useAccount } from "./Account";
import { useScanPopup } from "./ScanPopup";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const YEARS = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() - 3 + i));

/** The medicine drops into the drawer, and a tick appears. */
const Tuck = () => (
  <svg className="tuck" viewBox="0 0 120 84" aria-hidden="true">
    <g className="fall">
      <rect x="49" y="6" width="22" height="40" rx="11" fill="#fff" stroke="var(--ink)" strokeWidth="3" />
      <path d="M49 26h22v-9a11 11 0 0 0-22 0Z" fill="#e83f6f" stroke="var(--ink)" strokeWidth="3" />
    </g>
    <path d="M14 38h92v26a16 16 0 0 1-16 16H30a16 16 0 0 1-16-16Z" fill="var(--sun)" />
    <rect x="8" y="32" width="104" height="12" rx="6" fill="var(--blush)" stroke="var(--ink)" strokeWidth="2" />
    <path className="tick" d="m48 61 8 8 16-16" pathLength="1" fill="none" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

type Props = { match: Match; expiry: string | null; photo: Blob | null };

export function SaveToBox({ match, expiry: printed, photo }: Props) {
  const { signIn, box, save } = useAccount();
  const popup = useScanPopup();
  const [month, setMonth] = useState("");
  const [year, setYear] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [putIn, setPutIn] = useState(false);
  if (!signIn) return null;

  const expiry = printed ?? (month && year ? `${year}-${month}` : null);
  const half = !printed && Boolean(month) !== Boolean(year);
  const saved = box.some((item) => item.medicine.id === match.id && item.expiry === expiry);

  async function put() {
    if (!printed && !asking) return setAsking(true);
    setBusy(true);
    const problem = await save({ medicineId: match.id, expiry, photo });
    setError(problem);
    setPutIn(!problem);
    setBusy(false);
  }

  return (
    <div className="save">
      {asking && !saved && (
        <fieldset className="when">
          <legend>When does it expire? Look for EXP on the pack.</legend>
          <select autoFocus aria-label="Expiry month" value={month} onChange={(event) => setMonth(event.target.value)}>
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
      {error && (
        <p className="note alert" role="alert">
          {error}
        </p>
      )}
      {saved && putIn && <Tuck />}
      <button className="btn" type="button" disabled={saved || busy || half} onClick={put}>
        {saved ? "Saved in your box" : asking && !month && !year ? "Save without a date" : "Save to my box"}
      </button>
      {saved && (
        <Link className="btn line" href="/box" onClick={() => popup(false)}>
          Open my box
        </Link>
      )}
    </div>
  );
}
