import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import logo from "@/app/icon.svg";
import { BRAND } from "@/lib/brand";
import { AccountButton, AccountProvider } from "./Account";
import { BoxLink } from "./BoxLinks";
import { Footer } from "./Footer";
import { HomeLink } from "./HomeLink";
import { ScanButton, ScanPopup } from "./ScanPopup";

/** The top bar, the pop-ups and the account, for every page that needs them. */
export function Shell({ children }: { children: ReactNode }) {
  return (
    <AccountProvider>
      <ScanPopup>
        <a className="skip" href="#main">
          Skip to the page
        </a>
        <nav className="nav glass" aria-label="Main">
          <HomeLink>
            <Image src={logo} alt="" width={34} height={34} unoptimized loading="eager" />
            {BRAND}
          </HomeLink>
          <Link href="/#how">How it works</Link>
          <Link href="/#safe">Safety</Link>
          <BoxLink>My box</BoxLink>
          <AccountButton />
          <ScanButton />
        </nav>
        <main id="main">{children}</main>
        <Footer />
      </ScanPopup>
    </AccountProvider>
  );
}
