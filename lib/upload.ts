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
