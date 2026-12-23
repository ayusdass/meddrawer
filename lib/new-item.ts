import "server-only";
import type { NextRequest } from "next/server";
import { tinyPhoto } from "./upload";

/** Reads a small photo from the form. Throws BadImageError when it is not a photo. */
export async function photoField(form: FormData | null): Promise<Buffer | null> {
  const file = form?.get("photo");
  return file instanceof File ? tinyPhoto(Buffer.from(await file.arrayBuffer())) : null;
}

/** The medicine, expiry month and photo to save, or null when the form makes no sense. */
export async function newItem(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const medicineId = String(form?.get("medicineId") ?? "");
  const expiry = String(form?.get("expiry") ?? "") || null;
  // Nine digits always fit the database's int column.
  if (!/^\d{1,9}$/.test(medicineId)) return null;
  if (expiry && !/^20\d{2}-(0[1-9]|1[0-2])$/.test(expiry)) return null;
  return { medicineId: Number(medicineId), expiry, photo: await photoField(form) };
}
