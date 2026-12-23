import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { AccountButton, AccountProvider } from "./Account";
import { BoxLink } from "./BoxLinks";
import { PopupButton, Popups } from "./Popups";

/** The top bar, the pop-ups and the account, for every page that needs them. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <AccountProvider>
      <Popups>
        <a className="skip" href="#main">
          Skip to the page
        </a>
        <nav className="nav glass" aria-label="Main">
          <Link className="brand" href="/">
            {BRAND}
          </Link>
          <PopupButton opens="how" className="link">
            How it works
          </PopupButton>
          <Link href="/#safe">Safety</Link>
          <BoxLink>My box</BoxLink>
          <AccountButton />
          <PopupButton opens="scan" className="btn">
            Try a scan
          </PopupButton>
        </nav>
        <main id="main">{children}</main>
      </Popups>
    </AccountProvider>
  );
}
