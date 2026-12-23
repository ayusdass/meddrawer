"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAccount } from "./Account";

/** A link to the box's own page. It stays hidden until sign-in is set up. */
export function BoxLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    useAccount().signIn && (
      <Link className={className} href="/box">
        {children}
      </Link>
    )
  );
}
