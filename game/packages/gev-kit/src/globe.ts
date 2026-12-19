// The Cesium globe, built on GEV's application viewer. This file is loaded on demand (a dynamic import from the web
// app) so that Cesium's code is not downloaded by devices that use the light map. No Cesium ion, no API key, no Google
// tiles: the imagery is two NASA pictures served from the game's own origin.
import 'cesium/Build/Cesium/Widgets/widgets.css';
import * as Cesium from 'cesium';
import { createApplicationViewer } from 'gods-eye-view/application/viewer';
import type { Descent, GeoPoint, Globe, GlobeOptions, SatelliteMark } from './types.ts';

const CYAN = '#00E5D6';
const ORANGE = '#FF5A1F';
const YELLOW = '#FFD60A';
const PINK = '#FF2E88';
const rad = (d: number): number => (d * Math.PI) / 180;
const deg = (r: number): number => (r * 180) / Math.PI;

/** Points along the great circle between two places, with a height that swells in the middle. */
function arcPositions(a: GeoPoint, b: GeoPoint, t: number, steps = 64): Cesium.Cartesian3[] {
  const [x1, y1, z1] = unit(a);
  const [x2, y2, z2] = unit(b);
  const dot = Math.min(1, Math.max(-1, x1 * x2 + y1 * y2 + z1 * z2));
  const omega = Math.acos(dot);
  const peak = Math.min(1_500_000, omega * 6_371_000 * 0.15);
  const out: Cesium.Cartesian3[] = [];
  const n = Math.max(2, Math.round(steps * t));
  for (let i = 0; i <= n; i++) {
    const f = (i / n) * t;
    const s = omega < 1e-6 ? 0 : Math.sin(omega);
    const k1 = s === 0 ? 1 - f : Math.sin((1 - f) * omega) / s;
    const k2 = s === 0 ? f : Math.sin(f * omega) / s;
    const x = k1 * x1 + k2 * x2;
    const y = k1 * y1 + k2 * y2;
    const z = k1 * z1 + k2 * z2;
    const lat = deg(Math.atan2(z, Math.hypot(x, y)));
    const lon = deg(Math.atan2(y, x));
    out.push(Cesium.Cartesian3.fromDegrees(lon, lat, 20_000 + peak * Math.sin(Math.PI * f)));
  }
  return out;
}
function unit(p: GeoPoint): [number, number, number] {
  return [Math.cos(rad(p.lat)) * Math.cos(rad(p.lon)), Math.cos(rad(p.lat)) * Math.sin(rad(p.lon)), Math.sin(rad(p.lat))];
}
function slerp(a: GeoPoint, b: GeoPoint, t: number): GeoPoint {
  const [x1, y1, z1] = unit(a);
  const [x2, y2, z2] = unit(b);
  const omega = Math.acos(Math.min(1, Math.max(-1, x1 * x2 + y1 * y2 + z1 * z2)));
  if (omega < 1e-6) return { ...b };
  const s = Math.sin(omega);
  const k1 = Math.sin((1 - t) * omega) / s;
  const k2 = Math.sin(t * omega) / s;
  const x = k1 * x1 + k2 * x2;
  const y = k1 * y1 + k2 * y2;
  const z = k1 * z1 + k2 * z2;
  return { lat: deg(Math.atan2(z, Math.hypot(x, y))), lon: deg(Math.atan2(y, x)) };
}
const ease = (t: number): number => t * t * (3 - 2 * t);

export async function createGlobe(options: GlobeOptions): Promise<Globe> {
  // No Cesium ion: an empty token, and Cesium's own credit in place of the ion logo.
  Cesium.Ion.defaultAccessToken = '';
  Cesium.CreditDisplay.cesiumCredit = new Cesium.Credit('<a href="https://cesium.com/platform/cesiumjs/" target="_blank" rel="noreferrer noopener">CesiumJS</a>', true);
  const viewer = createApplicationViewer({ container: options.container, creditContainer: options.creditContainer, showRenderLoopErrors: false, msaa: 0 });
  const { scene, camera, entities } = viewer;
  const globe = scene.globe;
  globe.show = true;
  globe.baseColor = Cesium.Color.fromCssColorString('#05080F');
  globe.enableLighting = true;
  globe.showGroundAtmosphere = true;
  globe.depthTestAgainstTerrain = false;
  scene.screenSpaceCameraController.enableTilt = false;
  scene.screenSpaceCameraController.minimumZoomDistance = 400_000;
  viewer.resolutionScale = Math.min(globalThis.devicePixelRatio || 1, 1.5);

  const everything = Cesium.Rectangle.fromDegrees(-180, -90, 180, 90);
  const [day, night] = await Promise.all([
    Cesium.SingleTileImageryProvider.fromUrl(`${options.basemapBase}blue-marble.jpg`, { rectangle: everything, credit: 'NASA Blue Marble' }),
    Cesium.SingleTileImageryProvider.fromUrl(`${options.basemapBase}black-marble.jpg`, { rectangle: everything, credit: 'NASA Black Marble' }),
  ]);
  const dayLayer = viewer.imageryLayers.addImageryProvider(day);
  dayLayer.nightAlpha = 0;
  const nightLayer = viewer.imageryLayers.addImageryProvider(night);
  nightLayer.dayAlpha = 0;

  viewer.clock.currentTime = Cesium.JulianDate.fromDate(new Date());
  viewer.clock.multiplier = options.clockMultiplier ?? 1;
  viewer.clock.shouldAnimate = true;

  const color = (css: string, alpha = 1): Cesium.Color => Cesium.Color.fromCssColorString(css).withAlpha(alpha);
  const ground = (p: GeoPoint, h = 0): Cesium.Cartesian3 => Cesium.Cartesian3.fromDegrees(p.lon, p.lat, h);
  const dot = (p: GeoPoint, css: string, size = 15): Cesium.Entity =>
    entities.add({ position: ground(p), point: { pixelSize: size, color: color(css), outlineColor: Cesium.Color.WHITE, outlineWidth: 2, disableDepthTestDistance: Number.POSITIVE_INFINITY } });

  let pickHandler: ((p: GeoPoint) => void) | undefined;
  let pickEnabled = true;
  const input = new Cesium.ScreenSpaceEventHandler(scene.canvas);
  input.setInputAction((click: { position: Cesium.Cartesian2 }) => {
    if (!pickEnabled || !pickHandler) return;
    const hit = camera.pickEllipsoid(click.position, scene.globe.ellipsoid);
    if (!hit) return;
    const c = Cesium.Cartographic.fromCartesian(hit);
    pickHandler({ lat: deg(c.latitude), lon: deg(c.longitude) });
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  let pin: Cesium.Entity | undefined;
  let trackEntities: Cesium.Entity[] = [];
  let answerEntities: Cesium.Entity[] = [];
  let satEntities = new Map<string, Cesium.Entity>();
  let orbitLine: Cesium.Entity | undefined;
  let arc: Cesium.Entity | undefined;
  let spinRate = 0;
  let last = performance.now();
  let descentTick: (() => void) | undefined;

  const removeTick = scene.preRender.addEventListener(() => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (spinRate !== 0) camera.rotate(Cesium.Cartesian3.UNIT_Z, -rad(spinRate) * dt);
    descentTick?.();
  });

  const clearList = (list: Cesium.Entity[]): void => {
    for (const e of list) entities.remove(e);
    list.length = 0;
  };

  const api: Globe = {
    onPick: (h) => {
      pickHandler = h;
    },
    setPickEnabled: (e) => {
      pickEnabled = e;
    },
    setPin(p) {
      if (pin) entities.remove(pin);
      pin = p ? dot(p, CYAN) : undefined;
    },
    setTrack(points) {
      clearList(trackEntities);
      if (!points || points.length < 2) return;
      const positions = points.map(([lat, lon]) => ground({ lat, lon }, 30_000));
      trackEntities.push(
        entities.add({ polyline: { positions, width: 5, material: new Cesium.PolylineGlowMaterialProperty({ glowPower: 0.25, color: color(YELLOW) }), clampToGround: false } }),
      );
      const [lat, lon] = points[points.length - 1]!;
      trackEntities.push(dot({ lat, lon }, YELLOW, 18));
      const [lat0, lon0] = points[0]!;
      trackEntities.push(dot({ lat: lat0, lon: lon0 }, PINK, 8));
    },
    setAnswer(p, path) {
      clearList(answerEntities);
      if (path && path.length > 1) {
        answerEntities.push(
          entities.add({ polyline: { positions: path.map(([lat, lon]) => ground({ lat, lon }, 30_000)), width: 3, material: new Cesium.PolylineDashMaterialProperty({ color: color(YELLOW) }) } }),
        );
      }
      if (p) answerEntities.push(dot(p, ORANGE, 18));
    },
    setSatellites(marks: readonly SatelliteMark[]) {
      const live = new Set<string>();
      for (const m of marks) {
        live.add(m.id);
        const position = Cesium.Cartesian3.fromDegrees(m.lon, m.lat, m.altKm * 1000);
        const existing = satEntities.get(m.id);
        if (existing) existing.position = new Cesium.ConstantPositionProperty(position);
        else
          satEntities.set(
            m.id,
            entities.add({ position, point: { pixelSize: m.highlight ? 11 : 7, color: color(m.highlight ? YELLOW : CYAN), outlineColor: color('#05080F'), outlineWidth: 1 } }),
          );
      }
      for (const [id, e] of satEntities) {
        if (!live.has(id)) {
          entities.remove(e);
          satEntities.delete(id);
        }
      }
    },
    setOrbitLine(points) {
      if (orbitLine) entities.remove(orbitLine);
      orbitLine = undefined;
      if (!points || points.length < 2) return;
      orbitLine = entities.add({
        polyline: { positions: points.map(([lat, lon, alt]) => Cesium.Cartesian3.fromDegrees(lon, lat, alt * 1000)), width: 1.5, material: color(CYAN, 0.55) },
      });
    },
    jumpTo(p, heightKm) {
      camera.setView({ destination: ground(p, heightKm * 1000), orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 } });
    },
    spin(rate) {
      spinRate = rate;
    },
    descend(from, to, { seconds, reduced }): Descent {
      const start = from ?? to;
      const highKm = from ? 6500 : 4500;
      const lowKm = 3000;
      let finish: () => void = () => {};
      const done = new Promise<void>((resolve) => {
        finish = resolve;
      });
      const place = (t: number): void => {
        const at = slerp(start, to, ease(t));
        const h = (highKm + (lowKm - highKm) * ease(t)) * 1000;
        camera.setView({ destination: ground(at, h), orientation: { heading: 0, pitch: -Math.PI / 2, roll: 0 } });
      };
      const showArc = (t: number): void => {
        if (arc) entities.remove(arc);
        arc = from ? entities.add({ polyline: { positions: arcPositions(start, to, Math.max(0.02, ease(t))), width: 4, material: color(ORANGE) } }) : undefined;
      };
      let ended = false;
      const end = (): void => {
        if (ended) return;
        ended = true;
        descentTick = undefined;
        place(1);
        showArc(1);
        finish();
      };
      if (reduced || seconds <= 0) {
        end();
        return { done, skip: end };
      }
      const t0 = performance.now();
      descentTick = () => {
        const t = Math.min(1, (performance.now() - t0) / (seconds * 1000));
        place(t);
        showArc(t);
        if (t >= 1) end();
      };
      return { done, skip: end };
    },
    clearReveal() {
      descentTick = undefined;
      if (arc) entities.remove(arc);
      arc = undefined;
      clearList(answerEntities);
    },
    centre() {
      const rect = scene.canvas.getBoundingClientRect();
      const hit = camera.pickEllipsoid(new Cesium.Cartesian2(rect.width / 2, rect.height / 2), scene.globe.ellipsoid);
      if (!hit) return null;
      const c = Cesium.Cartographic.fromCartesian(hit);
      return { lat: deg(c.latitude), lon: deg(c.longitude) };
    },
    destroy() {
      removeTick();
      input.destroy();
      viewer.destroy();
    },
  };
  return api;
}
export type { Descent, GeoPoint, Globe, GlobeOptions, SatelliteMark } from './types.ts';
