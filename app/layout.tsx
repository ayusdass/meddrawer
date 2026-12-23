import type { Metadata } from "next";
import { Anek_Latin } from "next/font/google";
import { BRAND } from "@/lib/brand";
import "./globals.css";

const anek = Anek_Latin({ subsets: ["latin"], axes: ["wdth"], variable: "--anek" });

export const metadata: Metadata = {
  title: `${BRAND}: what is this medicine for?`,
  description: "Photograph a medicine strip and read what it is for in plain words.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={anek.variable}>
      <body>{children}</body>
    </html>
  );
}
