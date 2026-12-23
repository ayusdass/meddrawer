import { boxPhoto, setBoxPhoto } from "@/lib/account";
import { NOT_CLEAR } from "@/lib/messages";
import { photoField } from "@/lib/new-item";
import { BadImageError } from "@/lib/upload";
import { done, fail, itemRoute, showPhoto } from "@/lib/user-route";

export const GET = itemRoute("/api/box/[id]/photo", async (_request, mine, id) =>
  showPhoto(await mine((tx) => boxPhoto(tx, id))),
);

export const PUT = itemRoute("/api/box/[id]/photo", async (request, mine, id) => {
  try {
    const photo = await photoField(await request.formData().catch(() => null));
    return photo ? done(await mine((tx) => setBoxPhoto(tx, id, photo))) : fail(NOT_CLEAR, 400);
  } catch (error) {
    if (error instanceof BadImageError) return fail(NOT_CLEAR, 400);
    throw error;
  }
});
