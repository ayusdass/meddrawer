import { removeBoxItem } from "@/lib/account";
import { done, itemRoute } from "@/lib/user-route";

export const DELETE = itemRoute("/api/box/[id]", async (_request, mine, id) =>
  done(await mine((tx) => removeBoxItem(tx, id))),
);
