const MAX_SIDE = 1600;
/** Enough to recognise a strip by its shape and colour. */
export const TINY = 400;
const MAX_BYTES = 2 * 1024 * 1024;

/** Makes a JPEG small enough to upload. Redrawing it also drops hidden data such as location. */
export async function shrink(file: File, maxSide = MAX_SIDE): Promise<Blob> {
  const photo = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(photo.width, photo.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(photo.width * scale);
  canvas.height = Math.round(photo.height * scale);
  canvas.getContext("2d")!.drawImage(photo, 0, 0, canvas.width, canvas.height);
  photo.close();

  for (const quality of [0.85, 0.6, 0.3]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size < MAX_BYTES) return blob;
  }
  throw new Error("The photo could not be made small enough");
}
