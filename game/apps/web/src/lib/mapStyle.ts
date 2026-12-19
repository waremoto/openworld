import type { StyleSpecification } from 'maplibre-gl';
import worldUrl from '../../../../data/ne_110m_admin_0_countries.geojson?url';

/** An offline guess-map style: Natural Earth country outlines on the palette's near-black. No tile server, no key. */
export const mapStyle: StyleSpecification = {
  version: 8,
  sources: { world: { type: 'geojson', data: worldUrl } },
  layers: [
    { id: 'sea', type: 'background', paint: { 'background-color': '#0B1A2B' } },
    { id: 'land', type: 'fill', source: 'world', paint: { 'fill-color': '#1F4A3A' } },
    { id: 'borders', type: 'line', source: 'world', paint: { 'line-color': '#00E5D6', 'line-width': 0.7, 'line-opacity': 0.75 } },
  ],
};
