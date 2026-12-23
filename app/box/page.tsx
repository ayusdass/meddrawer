import type { Metadata } from "next";
import { Box } from "@/components/Box";
import { Shell } from "@/components/Shell";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = { title: `${BRAND}: my medicine box` };

export default function BoxPage() {
  return (
    <Shell>
      <Box />
    </Shell>
  );
}
