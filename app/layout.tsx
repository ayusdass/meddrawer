import type { Metadata } from "next";
import { Anek_Latin } from "next/font/google";
import { connection } from "next/server";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const anek = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--anek" });

export const metadata: Metadata = {
  title: `${BRAND}: what is this medicine for?`,
  description: "Photograph a medicine strip and read what it is for in plain words.",
  // Open to anyone with the link, but not promoted: no pharmacist has checked the facts.
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Every page needs a fresh nonce from proxy.ts, so none can be built ahead of time.
  await connection();
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
