"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** The logo. On the home page itself it glides to the top, where Next.js would stop partway. */
export function HomeLink({ children }: { children: ReactNode }) {
  const home = usePathname() === "/";
  return (
    <Link className="brand" href="/" scroll={!home} onClick={() => home && scrollTo({ top: 0 })}>
      {children}
    </Link>
  );
}
