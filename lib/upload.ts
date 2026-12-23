import "server-only";
import sharp from "sharp";

const MAX_PIXELS = 20_000_000;

// The file's own bytes decide what it is. Everything but these three is refused before decoding.
sharp.block({ operation: ["VipsForeignLoad"] });
sharp.unblock({
  operation: ["VipsForeignLoadJpegBuffer", "VipsForeignLoadPngBuffer", "VipsForeignLoadWebpBuffer"],
});

export class BadImageError extends Error {}

/** Redraws the photo as a new JPEG, which leaves behind hidden data such as location. */
export async function cleanImage(input: Buffer): Promise<Buffer> {
  try {
    return await sharp(input, { limitInputPixels: MAX_PIXELS })
      .autoOrient()
      .jpeg({ quality: 90 })
      .toBuffer();
  } catch (error) {
    throw new BadImageError("Not a usable photo", { cause: error });
  }
}

const TINY = 400;

/** The whole strip, small and in colour, so its owner can find it in the box. About 20 KB. */
export async function tinyPhoto(input: Buffer): Promise<Buffer> {
  return sharp(await cleanImage(input))
    .resize({ width: TINY, height: TINY, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 65 })
    .toBuffer();
}
