// The only door to God's Eye View (GEV) in game/. Every import below names a key of GEV's published `exports`;
// tests/gev-boundary.test.ts fails on anything else. The Cesium globe is in ./globe.ts and is loaded on demand.
export { CONTRACT_VERSION, checkRendererShape } from 'gods-eye-view/render/contract';
export { createStubRenderer } from 'gods-eye-view/render/stub';
