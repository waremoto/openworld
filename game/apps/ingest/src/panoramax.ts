/** Panoramax STAC search (open API, no key). Pictures live on federated instances; we only read their metadata and SD image URL. */

export interface Candidate {
  sourceId: string;
  lat: number;
  lon: number;
  /** The standard-definition image on the instance that holds it. */
  imageUrl: string;
  licence: string;
  attribution: string;
  collectionId: string;
  /** Item URL on the meta-catalogue, kept for provenance only. */
  sourceUrl: string;
}

export interface SearchOptions {
  baseUrl: string;
  /** west, south, east, north */
  bbox: [number, number, number, number];
  limit: number;
  fetchImpl?: (url: string) => Promise<Response>;
}

export function searchUrl({ baseUrl, bbox, limit }: Pick<SearchOptions, 'baseUrl' | 'bbox' | 'limit'>): string {
  const url = new URL('/api/search', baseUrl);
  url.searchParams.set('bbox', bbox.join(','));
  url.searchParams.set('limit', String(limit));
  return url.toString();
}

interface StacFeature {
  id?: string;
  geometry?: { coordinates?: number[] };
  collection?: string;
  providers?: { name?: string; roles?: string[] }[];
  links?: { rel?: string; href?: string }[];
  assets?: Record<string, { href?: string } | undefined>;
  properties?: Record<string, unknown>;
}

/** Null when the picture is not usable: not ready, no licence, no SD image or no position. */
export function toCandidate(feature: StacFeature): Candidate | null {
  const props = feature.properties ?? {};
  const licence = typeof props.license === 'string' ? props.license : '';
  const coords = feature.geometry?.coordinates;
  const imageUrl = feature.assets?.sd?.href;
  if (props['geovisio:status'] !== 'ready' || !licence || !imageUrl || coords?.[0] === undefined || coords[1] === undefined || !feature.id || !feature.collection) return null;
  const producer = feature.providers?.find((p) => p.roles?.includes('producer'))?.name ?? feature.providers?.[0]?.name ?? 'unknown';
  const self = feature.links?.find((l) => l.rel === 'self')?.href ?? '';
  return {
    sourceId: feature.id,
    lat: coords[1]!,
    lon: coords[0]!,
    imageUrl,
    licence,
    attribution: `Photo by ${producer} / Panoramax contributors, ${licence}`,
    collectionId: feature.collection,
    sourceUrl: self,
  };
}

/** One usable picture per collection, so a drive-by sequence does not fill the pool. */
export async function searchPictures(options: SearchOptions): Promise<Candidate[]> {
  const fetchImpl = options.fetchImpl ?? ((url: string) => fetch(url, { headers: { 'user-agent': 'openworld-ingest/0.1' } }));
  const res = await fetchImpl(searchUrl(options));
  if (!res.ok) throw new Error(`Panoramax search failed: HTTP ${res.status}`);
  const body = (await res.json()) as { features?: StacFeature[] };
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const f of body.features ?? []) {
    const c = toCandidate(f);
    if (!c || seen.has(c.collectionId)) continue;
    seen.add(c.collectionId);
    out.push(c);
  }
  return out;
}
