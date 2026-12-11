import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { reencode } from '../src/image.ts';

async function jpegWithMetadata(width = 2048): Promise<Buffer> {
  return sharp({ create: { width, height: 600, channels: 3, background: '#446688' } })
    .withExif({
      IFD0: { Copyright: 'secret-copyright', Software: 'secret-camera-software' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '48/1 51/1 24/1', GPSLongitudeRef: 'E', GPSLongitude: '2/1 21/1 7/1' },
    })
    .jpeg()
    .toBuffer();
}

describe('reencode', () => {
  it('the test input really carries EXIF with GPS', async () => {
    const input = await jpegWithMetadata();
    expect((await sharp(input).metadata()).exif).toBeDefined();
    expect(input.includes(Buffer.from('secret-copyright'))).toBe(true);
  });

  it('outputs a JPEG with no EXIF, no GPS and no embedded strings, at most 1024 px wide', async () => {
    const out = await reencode(await jpegWithMetadata());
    const meta = await sharp(out).metadata();
    expect(meta.format).toBe('jpeg');
    expect(meta.exif, 'no EXIF block').toBeUndefined();
    expect(meta.icc, 'no ICC profile').toBeUndefined();
    expect(meta.xmp, 'no XMP').toBeUndefined();
    expect(meta.width).toBeLessThanOrEqual(1024);
    expect(Buffer.from(out).includes(Buffer.from('Exif'))).toBe(false);
    expect(Buffer.from(out).includes(Buffer.from('secret-copyright'))).toBe(false);
    expect(Buffer.from(out).includes(Buffer.from('GPS'))).toBe(false);
  });

  it('does not enlarge a small image', async () => {
    const out = await reencode(await jpegWithMetadata(400));
    expect((await sharp(out).metadata()).width).toBe(400);
  });
});
