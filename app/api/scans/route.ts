import { addScan } from "@/lib/account";
import { NOT_CLEAR, NOT_FOUND } from "@/lib/messages";
import { newItem } from "@/lib/new-item";
import { BadImageError } from "@/lib/upload";
import { fail, userRoute } from "@/lib/user-route";

export const POST = userRoute("/api/scans", async (request, mine) => {
  try {
    const item = await newItem(request);
    if (!item) return fail(NOT_FOUND, 400);
    const id = await mine((tx) => addScan(tx, item));
    return id ? Response.json({ id }) : fail(NOT_FOUND, 404);
  } catch (error) {
    if (error instanceof BadImageError) return fail(NOT_CLEAR, 400);
    throw error;
  }
});
