import type { ReactNode } from "react";
import { kindOf, type Kind } from "@/lib/kind";

const DRAWINGS: Record<Kind, ReactNode> = {
  tablet: (
    <g transform="rotate(-40 16 16)">
      <path d="M16 10H9a6 6 0 0 0 0 12h7Z" fill="var(--sun)" />
      <path d="M16 10h7a6 6 0 0 1 0 12h-7Z" fill="#fff" />
    </g>
  ),
  cream: (
    <>
      <path d="M9 5h14l-2 17H11Z" fill="#fff" />
      <path d="M12.5 22h7v5h-7Z" fill="var(--sun)" />
      <path d="M10 11h12" />
    </>
  ),
  drops: (
    <>
      <path d="M16 5c5 6 7.5 9.5 7.5 13.5a7.5 7.5 0 0 1-15 0C8.5 14.5 11 11 16 5Z" fill="#8fd8ce" />
      <path d="M12.5 19a3.5 3.5 0 0 0 3.5 3.5" />
    </>
  ),
  bottle: (
    <>
      <path d="M12 4h8v5h-8Z" fill="#fff" />
      <path d="M12 9h8l3 5v11a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V14Z" fill="var(--sun)" />
      <path d="M9 17h14v6H9Z" fill="#fff" />
    </>
  ),
  inhaler: (
    <>
      <path d="M12 4h9v9h-9Z" fill="#fff" />
      <path d="M10 11h13v16h-8v-7H6v-5h4Z" fill="#8fd8ce" />
    </>
  ),
  injection: (
    <g transform="rotate(45 16 16)">
      <path d="M12 9h8v12h-8Z" fill="#8fd8ce" />
      <path d="M16 21v7M16 9V4M12.5 4h7M12 13h4M12 17h4" />
    </g>
  ),
};

/** A small drawing of what kind of medicine this is. The name beside it says the same in words. */
export function KindIcon({ brand }: { brand: string }) {
  const kind = kindOf(brand);
  return (
    kind && (
      <svg className="kind" viewBox="0 0 32 32" data-kind={kind} aria-hidden="true">
        {DRAWINGS[kind]}
      </svg>
    )
  );
}
