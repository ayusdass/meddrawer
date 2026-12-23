import { removeScan } from "@/lib/account";
import { done, itemRoute } from "@/lib/user-route";

export const DELETE = itemRoute("/api/scans/[id]", async (_request, mine, id) =>
  done(await mine((tx) => removeScan(tx, id))),
);
