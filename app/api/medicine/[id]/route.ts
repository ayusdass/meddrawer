import type { NextRequest } from "next/server";
import { getDb } from "@/lib/db";
import { factsFor } from "@/lib/facts";
import { medicineById } from "@/lib/match";
import { NOT_FOUND } from "@/lib/messages";

export async function GET(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // Nine digits always fit the database's int column.
  const medicine = /^\d{1,9}$/.test(id) ? await medicineById(getDb(), Number(id)) : null;
  if (!medicine) return Response.json({ error: NOT_FOUND }, { status: 404 });
  return Response.json({ medicine, ...factsFor(medicine.salts) });
}
