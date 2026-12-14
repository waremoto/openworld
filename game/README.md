# OPENWORLD (`game/`)

A free, fast geography party game played on a live planet. This folder is the game; GEV's own source outside it is
untouched, and only `packages/gev-kit` imports it. Needs Node 24. Plan:
[../docs/research/openworld-plan-v2-2026-12-12.md](../docs/research/openworld-plan-v2-2026-12-12.md); source verdicts:
[docs/recon.md](docs/recon.md).

```
npm run setup     # installs the repository root (npm ci --omit=dev), then game/ (npm ci); plain npm ci is not enough
npm test          # unit tests: core, proto, ingest, server (leak tests), bots (2000-match simulation), web, guards
npm run test:e2e  # Playwright, headless: Classic and Orbit Drop on the globe, light mode, contrast (installs Chromium)
```

## Play

```
npm run dev -w apps/server      # stand-in for NetcodeGG on :8787 (PORT, AI_TAG=visible|hidden|admin, BOT_SPEED)
npm run build -w apps/web && npm run preview -w apps/web   # the game at http://127.0.0.1:5173 (or: npm run dev -w apps/web)
```

The home screen is the turning planet with the day and night line and satellites on real orbits. Pick a game:

- **Classic**: look at the photograph, click the globe to pin, press GUESS. Five rounds of up to 5000 points.
- **Orbit Drop**: a satellite's recent ground track is drawn and stops. Pin where it will be in the stated minutes.
- **Country Rush**: name the country in the photograph from the list. All or nothing.
- **Play vs bot**: Classic with a bot opponent; its result row carries the "AI" tag.

After each guess the camera descends from your pin to the answer, draws the arc and shows the distance, the score and
the photo's credit. Press Skip to cut it short; with reduced motion in your system it cuts straight to the answer.

**Light mode.** Weak devices (two cores or fewer, 2 GB or less, data saver) get the light map by themselves: the MapLibre
map in its globe projection, with no Cesium download. Choose it yourself with the **Map** setting on the home screen, or
open `/?surface=light` (`/?surface=globe` forces the 3D globe). A device with no WebGL shows a plain message.

## More

```
npm run sim -w apps/bots -- --matches 2000 [--minigame classic|country|orbit]   # bots over the protocol, mean score per Elo band
npm run upstream                # what a merge of upstream GEV would bring (docs/reference/upstream-sync.md)
```

`packages/core` pure TypeScript minigames (Classic, Country Rush, Orbit Drop), playlists, orbit propagator ·
`packages/proto` zod messages · `packages/gev-kit` the Cesium globe through GEV · `apps/ingest` · `apps/server` ·
`apps/web` · `apps/bots`. Every source is credited in the game (Credits on the home screen).
