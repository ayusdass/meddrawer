"use client";

import { useState } from "react";

type Props = { className?: string; label: string; name?: string; sure: string; onConfirm: () => void };

/** Deletes only on the second press, because there is no way back. */
export function ConfirmButton({ className, label, name, sure, onConfirm }: Props) {
  const [asked, setAsked] = useState(false);
  return (
    <button
      className={className}
      type="button"
      aria-label={asked ? undefined : name}
      onClick={() => (asked ? onConfirm() : setAsked(true))}
      onBlur={() => setAsked(false)}
    >
      {asked ? sure : label}
    </button>
  );
}
