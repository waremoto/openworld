import sharp from 'sharp';

const MAX_WIDTH = 1024;

/**
 * Re-encode a picture so it carries no metadata: no EXIF, GPS, ICC profile or XMP. Orientation is applied to the
 * pixels first, so removing the EXIF block does not rotate the image. Sharp drops all metadata unless asked to keep it.
 */
export async function reencode(input: Uint8Array): Promise<Uint8Array> {
  const out = await sharp(input)
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();
  return new Uint8Array(out);
}
