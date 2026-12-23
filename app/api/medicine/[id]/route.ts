import type { NextRequest } from "next/server";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { factsFor, rowsFor } from "@/lib/facts";
import { formOf } from "@/lib/form";
import { medicineById } from "@/lib/match";
import { NOT_FOUND } from "@/lib/messages";
import { sameSalt } from "@/lib/salt";

type Context = { params: Promise<{ id: string }> };

export const GET = route("/api/medicine/[id]", async (request: NextRequest, { params }: Context) => {
  const { id } = await params;
  // `?salt=` names what was printed on the strip, which can be more than our database knows.
  const printed = request.nextUrl.searchParams.getAll("salt");
  if (printed.length > 50 || printed.some((name) => name.length > 80)) {
    return Response.json({ error: NOT_FOUND }, { status: 400 });
  }
  // Nine digits always fit the database's int column.
  const medicine = /^\d{1,9}$/.test(id) ? await medicineById(getDb(), Number(id)) : null;
  if (!medicine) return Response.json({ error: NOT_FOUND }, { status: 404 });

  const extra = printed
    .filter((name) => !medicine.salts.some((salt) => sameSalt(salt.name, name)))
    .map((name) => ({ name, strength: null }));
  return Response.json({
    medicine,
    form: formOf(medicine.brand),
    ...factsFor([...medicine.salts, ...extra], rowsFor(medicine.brand)),
  });
});
