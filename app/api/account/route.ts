import { asUser, deleteAccount, listBox, listScans } from "@/lib/account";
import { route } from "@/lib/api";
import { getDb } from "@/lib/db";
import { factsFor, rowsFor } from "@/lib/facts";
import { formOf } from "@/lib/form";
import { currentUser, signInReady, signOut } from "@/lib/session";
import { PRIVATE, userRoute } from "@/lib/user-route";

export const GET = route("/api/account", async () => {
  const user = await currentUser();
  const [items, scans] = user
    ? await asUser(getDb(), user.id, async (tx) => [await listBox(tx), await listScans(tx)] as const)
    : [[], []];
  const box = items.map((item) => ({
    ...item,
    form: formOf(item.medicine.brand),
    uses: factsFor(item.medicine.salts, rowsFor(item.medicine.brand)).facts.flatMap((f) => f.uses),
  }));
  const who = user && { name: user.name, email: user.email };
  return Response.json({ signIn: signInReady(), user: who, box, scans }, { headers: PRIVATE });
});

export const DELETE = userRoute("/api/account", async (_request, mine) => {
  await mine(deleteAccount);
  await signOut();
  return Response.json({});
});
