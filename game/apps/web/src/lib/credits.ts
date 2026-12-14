export interface Credit {
  name: string;
  what: string;
  licence: string;
  url: string;
}

/** Every source the game uses, shown on the Credits screen. A clue's own credit is shown with its reveal. */
export const CREDITS: readonly Credit[] = [
  { name: 'NASA Blue Marble Next Generation', what: 'daytime picture of the planet', licence: 'NASA imagery, public domain', url: 'https://visibleearth.nasa.gov/collection/1484/blue-marble' },
  { name: 'NASA Black Marble (VIIRS)', what: 'night-time lights of the planet', licence: 'NASA imagery, public domain', url: 'https://blackmarble.gsfc.nasa.gov/' },
  { name: 'NASA GIBS', what: 'the service both pictures were fetched from', licence: 'NASA open data', url: 'https://earthdata.nasa.gov/gibs' },
  { name: 'CelesTrak (NORAD element sets)', what: 'satellite orbits on the home screen and in Orbit Drop', licence: 'public data', url: 'https://celestrak.org/' },
  { name: 'Panoramax contributors', what: 'street-level photographs in Classic and Country Rush; each photo carries its author and licence at the reveal', licence: 'CC-BY-SA 4.0 or Etalab 2.0, per photo', url: 'https://panoramax.fr/' },
  { name: 'Natural Earth', what: 'country outlines of the light map and the country lookup', licence: 'public domain', url: 'https://www.naturalearthdata.com/' },
  { name: "God's Eye View", what: 'the globe viewer and renderer the planet is built on', licence: 'MIT', url: 'https://github.com/bilawalsidhu/gods-eye-view' },
  { name: 'CesiumJS', what: 'the 3D globe engine', licence: 'Apache 2.0', url: 'https://cesium.com/platform/cesiumjs/' },
  { name: 'MapLibre GL JS', what: 'the light map', licence: 'BSD 3-Clause', url: 'https://maplibre.org/' },
  { name: 'Vue, Pinia, Vite', what: 'the app', licence: 'MIT', url: 'https://vuejs.org/' },
];
