import { readFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import sharp from 'sharp';

const MAX_WIDTH = 1024;

/** Re-encode so no metadata (EXIF, GPS, ICC, XMP) can leave the server, whatever is on disk. */
export async function stripMetadata(input: Uint8Array): Promise<Buffer> {
  return sharp(input)
    .rotate()
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();
}

/**
 * Serves round images under opaque media keys. A key is registered when a round is generated and released when its
 * match ends. URLs contain only the key; headers carry no file name.
 */
export class Media {
  private readonly files = new Map<string, string>();
  private readonly cache = new Map<string, Buffer>();

  constructor(private readonly poolDir: string) {}

  register(mediaKey: string, imageFile: string): void {
    this.files.set(mediaKey, join(this.poolDir, 'images', imageFile));
  }

  release(mediaKeys: Iterable<string>): void {
    for (const key of mediaKeys) {
      this.files.delete(key);
      this.cache.delete(key);
    }
  }

  async bytes(mediaKey: string): Promise<Buffer | null> {
    const cached = this.cache.get(mediaKey);
    if (cached) return cached;
    const file = this.files.get(mediaKey);
    if (!file) return null;
    const out = await stripMetadata(await readFile(file));
    this.cache.set(mediaKey, out);
    return out;
  }

  /** Handles `GET /media/<key>.jpg`; returns false when the request is not a media request. */
  async handle(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
    const match = /^\/media\/([0-9a-f]{32})\.jpg$/.exec(req.url?.split('?')[0] ?? '');
    if (!match) return false;
    const body = await this.bytes(match[1]!);
    if (!body) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
      return true;
    }
    res.writeHead(200, {
      'content-type': 'image/jpeg',
      'content-length': body.length,
      'cache-control': 'private, max-age=300',
      'x-content-type-options': 'nosniff',
    });
    res.end(body);
    return true;
  }
}
