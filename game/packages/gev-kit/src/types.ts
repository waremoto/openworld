/** A place on the ground, in degrees. */
export interface GeoPoint {
  lat: number;
  lon: number;
}

export interface SatelliteMark extends GeoPoint {
  id: string;
  altKm: number;
  /** Drawn larger and in the accent colour. */
  highlight?: boolean;
}

export interface GlobeOptions {
  container: HTMLElement;
  /** Where Cesium writes its attribution. It stays visible. */
  creditContainer: HTMLElement;
  /** Folder the page serves Cesium's Workers, Assets, ThirdParty and Widgets from, such as `/cesium/`. */
  cesiumBase: string;
  /** Folder of the self-hosted Blue Marble and Black Marble pictures, such as `/basemap/`. */
  basemapBase: string;
  /** Turns the clock faster than real time (the home screen shows the day and night line moving). */
  clockMultiplier?: number;
}

export interface Descent {
  /** Resolves when the camera has arrived, or when it was skipped. */
  done: Promise<void>;
  skip(): void;
}

/** The one thing the game sees of the Cesium globe. */
export interface Globe {
  onPick(handler: (point: GeoPoint) => void): void;
  setPickEnabled(enabled: boolean): void;
  /** The player's pin, or none. */
  setPin(point: GeoPoint | null): void;
  /** The satellite's recent ground track and where it stopped; none to clear. */
  setTrack(points: readonly (readonly [number, number])[] | null): void;
  /** The answer's pin and, for a moving answer, its path. */
  setAnswer(point: GeoPoint | null, path?: readonly (readonly [number, number])[]): void;
  setSatellites(marks: readonly SatelliteMark[]): void;
  /** A line drawn at altitude through (lat, lon, altKm) triples. */
  setOrbitLine(points: readonly (readonly [number, number, number])[] | null): void;
  /** Puts the camera over a point at a height, all at once. */
  jumpTo(point: GeoPoint, heightKm: number): void;
  /** Slow turn of the planet, degrees a second; 0 stops it. */
  spin(degPerSec: number): void;
  /** Flies from `from` (or from `to` when none) to over `to`, drawing the arc; the camera ends over `to`. */
  descend(from: GeoPoint | null, to: GeoPoint, options: { seconds: number; reduced: boolean }): Descent;
  clearReveal(): void;
  /** The ground point under the middle of the screen. */
  centre(): GeoPoint | null;
  destroy(): void;
}
