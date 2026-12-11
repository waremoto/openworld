import { describe, expect, it } from 'vitest';
import { searchPictures, searchUrl, toCandidate } from '../src/panoramax.ts';

const feature = (over: Record<string, unknown> = {}, props: Record<string, unknown> = {}) => ({
  id: '49717db9-8f06-42f2-bbf4-fd441045876e',
  geometry: { type: 'Point', coordinates: [-7.505454, 38.95886] },
  collection: '8cc736ab-df38-45b6-a94a-f95fd328fe35',
  providers: [{ id: 'x', name: 'p4n-pics', roles: ['producer'] }],
  links: [
    { rel: 'self', href: 'https://api.panoramax.xyz/api/collections/8cc736ab/items/49717db9' },
    { rel: 'via', href: 'https://panoramax.openstreetmap.fr', instance_name: 'osm-fr' },
  ],
  assets: {
    hd: { href: 'https://panoramax.openstreetmap.fr/images/49/hd.jpg' },
    sd: { href: 'https://panoramax.openstreetmap.fr/derivates/49/sd.jpg' },
    thumb: { href: 'https://panoramax.openstreetmap.fr/derivates/49/thumb.jpg' },
  },
  properties: { license: 'CC-BY-SA-4.0', 'geovisio:status': 'ready', datetime: '2023-02-26T12:00:00+00:00' },
  ...over,
  ...(Object.keys(props).length ? { properties: { license: 'CC-BY-SA-4.0', 'geovisio:status': 'ready', ...props } } : {}),
});

describe('panoramax', () => {
  it('builds the keyless STAC search URL', () => {
    const url = new URL(searchUrl({ baseUrl: 'https://api.panoramax.xyz', bbox: [-9, 36, -6, 42], limit: 20 }));
    expect(url.pathname).toBe('/api/search');
    expect(url.searchParams.get('bbox')).toBe('-9,36,-6,42');
    expect(url.searchParams.get('limit')).toBe('20');
  });

  it('maps a STAC feature to a candidate with position, SD image, licence and attribution', () => {
    const c = toCandidate(feature());
    expect(c).toMatchObject({
      sourceId: '49717db9-8f06-42f2-bbf4-fd441045876e',
      lat: 38.95886,
      lon: -7.505454,
      imageUrl: 'https://panoramax.openstreetmap.fr/derivates/49/sd.jpg',
      licence: 'CC-BY-SA-4.0',
      collectionId: '8cc736ab-df38-45b6-a94a-f95fd328fe35',
    });
    expect(c!.attribution).toContain('p4n-pics');
    expect(c!.attribution).toContain('Panoramax');
    expect(c!.sourceUrl).toContain('api.panoramax.xyz');
  });

  it('skips pictures that are not ready, have no licence or no SD image', () => {
    expect(toCandidate(feature({}, { 'geovisio:status': 'preparing' }))).toBeNull();
    expect(toCandidate(feature({}, { license: undefined }))).toBeNull();
    expect(toCandidate(feature({ assets: {} }))).toBeNull();
  });

  it('searchPictures reads candidates from the API and keeps one picture per collection', async () => {
    const a = feature();
    const b = feature({ id: 'second' });
    const c = feature({ id: 'third', collection: 'other-collection' });
    const calls: string[] = [];
    const fetchImpl = async (url: string) => {
      calls.push(url);
      return { ok: true, status: 200, json: async () => ({ features: [a, b, c] }) } as Response;
    };
    const found = await searchPictures({ baseUrl: 'https://api.panoramax.xyz', bbox: [0, 0, 1, 1], limit: 10, fetchImpl });
    expect(calls).toHaveLength(1);
    expect(found.map((x) => x.sourceId)).toEqual(['49717db9-8f06-42f2-bbf4-fd441045876e', 'third']);
  });

  it('searchPictures throws on an HTTP error', async () => {
    const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}) }) as Response;
    await expect(searchPictures({ baseUrl: 'https://x', bbox: [0, 0, 1, 1], limit: 1, fetchImpl })).rejects.toThrow(/503/);
  });
});
