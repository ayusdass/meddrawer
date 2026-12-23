import { scanPhoto } from "@/lib/account";
import { itemRoute, showPhoto } from "@/lib/user-route";

export const GET = itemRoute("/api/scans/[id]/photo", async (_request, mine, id) =>
  showPhoto(await mine((tx) => scanPhoto(tx, id))),
);
