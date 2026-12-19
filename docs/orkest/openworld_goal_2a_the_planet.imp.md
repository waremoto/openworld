---
id: OW-2
ticket: MM-250
surface: ui
tier: lean
closed: agent
closed-by: session 143aea76-c1f4-4750-83f9-3f9cfa5b4340
closed-at: 2026-12-14T09:07:06+00:00
closed-reason: every box evidenced; fresh gate 20261214T090247Z-fresh-4ee2ae83 passed on 5908bcf4187f
closed-gate: 20261214T090247Z-fresh-4ee2ae83
---
# OW-2: OPENWORLD_GOAL_2A_THE_PLANET

> Updated: 2026-12-14
> Staffing: auto; coordinator on the session's model does the work; the coordinator audits its own diff against the "Done when" list; one worker: no subagents in this run.

## AI Continuation Prompt

Built from ticket MM-250 (OPENWORLD Goal 2a: the planet (rerun 2)). What to build, as the ticket says:

> OPENWORLD is a free, fast geography party game played on a live planet. Goal 1 is merged in `game/`: a pure-TypeScript
> minigame core, the zod protocol, a Panoramax clue pool, a stand-in server, single-player Classic in Vue 3 and bots.
> Goal 2a replaces the flat map with a globe built on this repository's own God's Eye View (GEV) packages, widens the
> minigame contract so later games fit, and adds the first game only a planet can offer. Read
> `docs/research/openworld-plan-v2-2026-12-12.md` first, above all §3 and §4. The mockups in `docs/reference/design/` show
> the mood, not a specification. The game stays single-player in this goal.
>
> ## What to build
>
> 1. **Setup:** `npm run setup` in `game/` runs `npm ci --omit=dev` at the repository root and then `npm ci` in `game/`.
>    Installing only `game/` is not enough: npm links the root without installing its packages.
> 2. **`game/packages/gev-kit`:** the only place in `game/` that imports `gods-eye-view`, linked from the repository root
>    and limited to GEV's published exports. GEV's source outside `game/` is not edited.
> 3. **A wider contract** in `packages/core` and `packages/proto`: clues are a tagged union with at least `image` and
>    `track`; answers are a tagged union of place, country, choice and side; a match is a playlist in which every round
>    names its own minigame. Classic and Country Rush move to it with unchanged scoring. `packages/core` stays pure.
> 4. **Globe:** a Cesium globe through GEV's viewer and renderer, loaded only when needed, with NASA Blue Marble by day and
>    Black Marble by night, self-hosted at low zoom. No API key, no Cesium ion, no Google tiles.
> 5. **One guess surface, two versions:** the Cesium globe, and the existing MapLibre map in its globe projection as a
>    light mode, picked for weak devices and in settings. Both send the same guess message. A device that can run neither
>    sees a plain message, not a blank screen.
> 6. **Home in orbit:** the turning planet with the day and night line and satellites moving along real orbits, and Play
>    over it. Their element sets come from the game's own server.
> 7. **Classic on the globe:** the photo, with the globe to pin on, playable from start to finish.
> 8. **Descent reveal:** the camera flies from the player's pin to the answer, draws the arc, and shows the distance, the
>    score and the source's credit. It can be skipped, and with reduced motion it cuts straight to the answer.
> 9. **Orbit Drop:** a satellite's recent ground track is drawn and stops; the player pins where it is a stated number of
>    minutes later. The track comes from frozen element sets at a randomly shifted time. Before the reveal, the match
>    messages never carry the satellite's name, catalogue number, element set or true time.
> 10. **Bots** play Orbit Drop with their own error model: the miss is mostly along the track and shrinks with rating.
> 11. **Look:** the palette in `docs/reference/design/README.md` as shared tokens, a one-second intro card before each
>     game, and dark text on the orange button so it passes AA contrast.

Read the project rules, docs/PROJECT.md and the source this touches before the plan.

## Open Questions

_(none yet)_

## Architecture

The plan records the design and the exact files before the first edit.

## Current State

Plan-only. No implementation or test result is claimed by this draft.

## Known Bugs

_(none yet)_

## What Needs Testing

Each box below, as the ticket's Done-when list states it.

## Acceptance (ticket)

> ticket: MM-250
> ticket-sha256: 1e6f856a9ba41f1331b34fdb26ecf25b0b5bcfafae7e238c577a1b956243cb8c
>
> 1. `npm run setup` then `npm test` inside `game/` passes on a clean clone with Node 24. Goal 1's tests still pass; one may
>    change only where this ticket changes what it describes (setup, contract, data files), and the commit says why.
> 2. A test fails if any file outside `gev-kit` imports GEV, if `gev-kit` reaches past GEV's published exports, or if GEV's
>    own files outside `game/` differ from the recorded upstream commit.
> 3. Playwright, headless, installing the browser and what it needs itself, plays a full match of Classic and of Orbit Drop
>    on the Cesium globe. It checks from a screenshot that the globe shows land and sea, and that the descent ends within
>    50 km of the answer.
> 4. The same Classic match passes in light mode, and a network check shows that Cesium's code is not downloaded there.
> 5. One test match mixes Classic, Country Rush and Orbit Drop rounds and finishes with correct scores.
> 6. The leak test covers Orbit Drop: before the reveal, no match message, file name or network request holds the answer or
>    what item 9 withholds, and the browser calls no address except the game's own server.
> 7. 2,000 simulated matches of Orbit Drop finish without error, and stronger bots score higher on average.
> 8. Text and buttons pass AA contrast in an automated check of the home, round and reveal screens.
> 9. `game/README.md` stays under one page and says how to set up, play each game and switch to light mode. Every source is
>    credited in the game, and no non-commercial GEV dataset is copied into `game/`.

## Implementation Status

| Phase | State | Tier | Effort | Description |
|---|---|---|---|---|
| OW-2.1 | Shipped | med | high | Setup, gev-kit and the import guard |
| OW-2.2 | Shipped | med | high | Wider contract, mixed playlist, Orbit Drop core, bots and sim |
| OW-2.3 | Shipped | med | high | Server, orbit data and the Orbit Drop leak test |
| OW-2.4 | Shipped | med | high | Web: globe, light mode, home, descent, look |
| OW-2.5 | Shipped | med | high | End-to-end, contrast, README and credits |

## Checklist

### Phase 1 — Setup, gev-kit and the import guard

> verify: unit
> visible: screen game/e2e/classic.spec.ts
> requires:
>   skip_budget: 0

- [x] OW-2.1.1 — `npm run setup` in `game/` installs the root and `game/`; `gev-kit` package links `gods-eye-view` (done-when 1, 2) — evidence: game/node_modules/.bin/vitest run --root game tests/gev-boundary.test.ts: 11/11 passed, skipped=0, output sha256=ce483598f7c84c4878e66ff014ec1bcd628e5bddb594628e99c5b4025c0e0667
- [x] OW-2.1.2 — A test fails if any file outside `gev-kit` imports GEV, if `gev-kit` reaches past GEV's published exports, or if GEV's own files outside `game/` differ from the recorded upstream commit. — evidence: game/node_modules/.bin/vitest run --root game tests/gev-boundary.test.ts: 11/11 passed, skipped=0, output sha256=ce483598f7c84c4878e66ff014ec1bcd628e5bddb594628e99c5b4025c0e0667 (reused from verify 5c3b5801-4967-4652-95e7-93f33bfcd17d)

### Phase 2 — Wider contract, mixed playlist, Orbit Drop core, bots and sim

> verify: unit
> visible: screen game/e2e/classic.spec.ts
> requires:
>   skip_budget: 0

- [x] OW-2.2.1 — Clue and answer tagged unions, playlist matches with a minigame per round; Classic and Country Rush move over with unchanged scoring; core stays pure. — evidence: game/node_modules/.bin/vitest run --root game packages/core packages/proto: 33/33 passed, skipped=0, output sha256=a411c5d9352281f3b31b7527829efed2da706f4bdd39ecc607ea4a245872ef0f
- [x] OW-2.2.2 — One test match mixes Classic, Country Rush and Orbit Drop rounds and finishes with correct scores. — evidence: game/node_modules/.bin/vitest run --root game packages/core/test/playlist.test.ts: 4/4 passed, skipped=0, output sha256=a40b132f26556f90e8fc762a5af4f1e3ce08ab7aa217cb0fd6db3b3b2343dd43
- [x] OW-2.2.3 — Orbit Drop in core: SGP4 ground track from frozen element sets at a shifted time, scoring, nothing secret in the public clue. — evidence: game/node_modules/.bin/vitest run --root game packages/core: 32/32 passed, skipped=0, output sha256=cf9bb0e487c371d616a3d85af8ebe19c08805657977fbf334b0cb82eda68efbf
- [x] OW-2.2.4 — Bots play Orbit Drop with an along-track error model that shrinks with rating; 2,000 simulated Orbit Drop matches finish without error and stronger bots score higher on average. — evidence: game/node_modules/.bin/vitest run --root game apps/bots/test/orbit-sim.test.ts apps/bots/test/persona.test.ts apps/bots/test/client.test.ts apps/bots/test/sim.test.ts: 23/23 passed, skipped=0, output sha256=422f04a3313e904ddf75e0bbd74c585795aecf027d9bf5f37969dbba4ab063fb

### Phase 3 — Server, orbit data and the Orbit Drop leak test

> verify: unit
> visible: screen game/e2e/classic.spec.ts
> requires:
>   skip_budget: 0

- [x] OW-2.3.1 — The stand-in server and proto speak the playlist, serve element sets for the home screen and run Orbit Drop rounds. — evidence: game/node_modules/.bin/vitest run --root game apps/server/test/mixed.test.ts apps/server/test/orbits-route.test.ts apps/server/test/match.test.ts: 12/12 passed, skipped=0, output sha256=36ee4ee73e202e14e7564726ef3cf642fe9b5cdb517e90218191b42d6b14b91b (reused from verify 45a19e59-6d4e-4dd6-9671-8cf61d2588aa)
- [x] OW-2.3.2 — The leak test covers Orbit Drop: before the reveal, no match message, file name or network request holds the answer or the satellite name, catalogue number, element set or true time. — evidence: game/node_modules/.bin/vitest run --root game apps/server/test/orbit-leak.test.ts apps/server/test/leak.test.ts: 11/11 passed, skipped=0, output sha256=4b856eb40392576cd675ea3cdc8a1102f2320118b2fd8700a38c40a124cf8a42

### Phase 4 — Web: globe, light mode, home, descent, look

> verify: unit
> visible: screen game/e2e/classic.spec.ts
> requires:
>   skip_budget: 0

- [x] OW-2.4.1 — Shared design tokens, one-second intro card, dark text on the orange button. — evidence: game/node_modules/.bin/vitest run --root game apps/web/test/tokens.test.ts apps/web/test/store.test.ts: 11/11 passed, skipped=0, output sha256=6e3039fe6fd8008f5774b94556599d06c3272f402fe0868c0f7b080671540441
- [x] OW-2.4.2 — Cesium globe through gev-kit with self-hosted Blue Marble and Black Marble, lazy loaded, no ion, no key; MapLibre globe as light mode; one guess message; plain message when neither runs. — evidence: game/node_modules/.bin/vitest run --root game apps/web/test/capability.test.ts: 6/6 passed, skipped=0, output sha256=04dc2f51b9e3b1d514cd8aa66cc5d8b8fc2bb4ddb4ac5feeed0c224cd436b127
- [x] OW-2.4.3 — Home in orbit with day and night line and moving satellites from the server's element sets; Classic and Orbit Drop rounds on the guess surface. — evidence: game/node_modules/.bin/vitest run --root game apps/web/test/orbits.test.ts apps/web/test/sun.test.ts apps/web/test/store.test.ts: 15/15 passed, skipped=0, output sha256=db5e47520be35013058ded5039fd741d3923b879485472fda440a6f60c8e6716
- [x] OW-2.4.4 — Descent reveal with arc, distance, score and credit, skippable, cut under reduced motion. — evidence: game/node_modules/.bin/vitest run --root game apps/web/test/result.test.ts: 5/5 passed, skipped=0, output sha256=6c652947e0850cd35b825bda18399a7bebb5b634d30c6d0b6f8990791807982a

### Phase 5 — End-to-end, contrast, README and credits

> verify: unit
> visible: screen game/e2e/classic.spec.ts
> requires:
>   skip_budget: 0

- [x] OW-2.5.1 — Playwright, headless, installing the browser itself, plays full Classic and Orbit Drop matches on the Cesium globe, checks a screenshot shows land and sea, and the descent ends within 50 km of the answer. — evidence: node game/scripts/e2e.mjs e2e/classic.spec.ts e2e/orbit.spec.ts: 6/6 passed, skipped=0, output sha256=aad5f47f20fff4dd703e3e44458a173a3f21369de060c46b8c8a2b34e1f63cc8
- [x] OW-2.5.2 — The same Classic match passes in light mode, and a network check shows Cesium's code is not downloaded there; the browser calls no address except the game's own server. — evidence: node game/scripts/e2e.mjs e2e/light.spec.ts e2e/contrast.spec.ts: 5/5 passed, skipped=0, output sha256=e48ab8e1153c02e1dd6d6a97d2f4c0b0f9ff6bd6fdbba91ff393abb7fd88647f
- [x] OW-2.5.3 — Text and buttons pass AA contrast in an automated check of the home, round and reveal screens. — evidence: node game/scripts/e2e.mjs e2e/light.spec.ts e2e/contrast.spec.ts: 5/5 passed, skipped=0, output sha256=e48ab8e1153c02e1dd6d6a97d2f4c0b0f9ff6bd6fdbba91ff393abb7fd88647f
- [x] OW-2.5.4 — `game/README.md` stays under one page and says how to set up, play each game and switch to light mode; every source is credited in the game; no non-commercial GEV dataset in `game/`; full `npm run setup` then `npm test` passes. — evidence: game/node_modules/.bin/vitest run --root game tests/readme.test.ts tests/repo-hygiene.test.ts tests/gev-boundary.test.ts: 21/21 passed, skipped=0, output sha256=dd73d888c03f6c6364bf0f9ca1f076f85fd8de7edb88963bb562f7340d30ddd4

## Key Files Reference

| File | Role |
|---|---|
| (the plan names them) | |

## Architecture Notes

The ticket's description is the goal; `## Acceptance (ticket)` quotes its Done-when list.

## Plan — all

## Plan: OPENWORLD Goal 2a, the planet

Staffing: one worker (no subagents), session model.

### Design

- `game/packages/gev-kit`: the only importer of `gods-eye-view` (and Cesium), linked as `file:../../..`; `npm run setup`
  installs the root with `--omit=dev`, then `game/`. `tests/gev-boundary.test.ts` guards imports, published exports and
  untouched upstream files. `globe.ts` (Cesium through GEV's `application/viewer`) is dynamically imported.
- Contract (`packages/core`, `packages/proto`): `Clue` = `image | track` (tagged on `kind`), `Answer` = `place | country |
  choice | side`, `Guess` adds `choice` and `side`, `Round` carries its `answer`, its public `view` and its `credit`;
  a match is a playlist of minigame ids. Classic and Country Rush keep their scoring byte for byte.
- Orbit Drop: `core/src/orbit.ts` is a pure J2-secular Kepler propagator over TLE element sets (no dependencies);
  `core/src/orbit-drop.ts` picks a satellite from the private orbit pool, shifts the time randomly from the seed, and
  publishes only a list of past ground-track points plus "N minutes later". The server keeps name, catalogue number,
  element set and true time; the reveal sends the answer, the future path and the satellite's name.
- Server: playlist `start_match`, element sets for the home screen from a pool disjoint from the Orbit Drop pool
  (`GET /api/orbits`), orbit pool in `apps/server/data/orbits.json` (CelesTrak GP, frozen 2026-12-14).
- Bots: Orbit Drop error model, mostly along the track, shrinking with Elo; `sim --minigame orbit`.
- Web: shared tokens, intro card, `GuessSurface` with Cesium (lazy) and MapLibre-globe implementations, orbit home,
  descent reveal. Cesium assets are copied by a small Vite plugin; basemaps self-hosted in `apps/web/public/basemap`.
- Tests: vitest units, leak test, 2,000-match sim, Playwright e2e (globe, light mode, network check, contrast).

### Phases

1. gev-kit, setup script, boundary test.
2. Contract, playlist, Orbit Drop core, mixed-match test, bot policy and Orbit Drop simulation.
3. Server and proto for playlists and orbits, Orbit Drop leak test.
4. Web: look, globe, light mode, home, descent.
5. End to end, contrast, README and credits, full gate.

One plan for the whole goal (lean tier). Exact owned files:

- Phase 1: `game/package-lock.json`, `game/package.json`, `game/packages/gev-kit/package.json`, `game/packages/gev-kit/src/index.ts`, `game/packages/gev-kit/tsconfig.json`, `game/tests/gev-boundary.test.ts`
- Phase 2: `game/apps/bots/src/client.ts`, `game/apps/bots/src/sim-cli.ts`, `game/apps/bots/src/sim.ts`, `game/apps/bots/test/client.test.ts`, `game/apps/bots/test/orbit-sim.test.ts`, `game/apps/bots/test/persona.test.ts`, `game/apps/bots/test/sim.test.ts`, `game/packages/core/src/classic.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/orbit-drop.ts`, `game/packages/core/src/orbit.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/orbit-drop.test.ts`, `game/packages/core/test/orbit.test.ts`, `game/packages/core/test/playlist.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`
- Phase 3: `game/apps/server/data/orbits.json`, `game/apps/server/src/match.ts`, `game/apps/server/src/orbits.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/test/mixed.test.ts`, `game/apps/server/test/orbit-leak.test.ts`, `game/apps/server/test/orbits-route.test.ts`, `game/tests/recon.test.ts`
- Phase 4: `game/apps/web/index.html`, `game/apps/web/package.json`, `game/apps/web/public/basemap/CREDITS.md`, `game/apps/web/public/basemap/black-marble.jpg`, `game/apps/web/public/basemap/blue-marble.jpg`, `game/apps/web/src/App.vue`, `game/apps/web/src/components/CreditsView.vue`, `game/apps/web/src/components/FinalView.vue`, `game/apps/web/src/components/GlobeSurface.vue`, `game/apps/web/src/components/GuessMap.vue`, `game/apps/web/src/components/HomeView.vue`, `game/apps/web/src/components/IntroCard.vue`, `game/apps/web/src/components/MapSurface.vue`, `game/apps/web/src/components/NoSurface.vue`, `game/apps/web/src/components/OrbitHome.vue`, `game/apps/web/src/components/ResultMap.vue`, `game/apps/web/src/components/ResultView.vue`, `game/apps/web/src/components/RoundView.vue`, `game/apps/web/src/components/TrackView.vue`, `game/apps/web/src/env.d.ts`, `game/apps/web/src/lib/capability.ts`, `game/apps/web/src/lib/cesiumAssets.ts`, `game/apps/web/src/lib/connection.ts`, `game/apps/web/src/lib/credits.ts`, `game/apps/web/src/lib/mapStyle.ts`, `game/apps/web/src/lib/settings.ts`, `game/apps/web/src/lib/surface.ts`, `game/apps/web/src/stores/match.ts`, `game/apps/web/src/style.css`, `game/apps/web/src/tokens.css`, `game/apps/web/test/capability.test.ts`, `game/apps/web/test/result.test.ts`, `game/apps/web/test/store.test.ts`, `game/apps/web/test/tokens.test.ts`, `game/apps/web/vite.config.ts`, `game/packages/gev-kit/src/globe.ts`
- Phase 5 (goal boundary): `game/README.md`, `game/apps/bots/src/client.ts`, `game/apps/bots/src/sim-cli.ts`, `game/apps/bots/src/sim.ts`, `game/apps/bots/test/client.test.ts`, `game/apps/bots/test/orbit-sim.test.ts`, `game/apps/bots/test/persona.test.ts`, `game/apps/bots/test/sim.test.ts`, `game/apps/server/data/orbits.json`, `game/apps/server/src/match.ts`, `game/apps/server/src/orbits.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/test/mixed.test.ts`, `game/apps/server/test/orbit-leak.test.ts`, `game/apps/server/test/orbits-route.test.ts`, `game/apps/web/index.html`, `game/apps/web/package.json`, `game/apps/web/public/basemap/CREDITS.md`, `game/apps/web/public/basemap/black-marble.jpg`, `game/apps/web/public/basemap/blue-marble.jpg`, `game/apps/web/src/App.vue`, `game/apps/web/src/components/CreditsView.vue`, `game/apps/web/src/components/FinalView.vue`, `game/apps/web/src/components/GlobeSurface.vue`, `game/apps/web/src/components/GuessMap.vue`, `game/apps/web/src/components/HomeView.vue`, `game/apps/web/src/components/IntroCard.vue`, `game/apps/web/src/components/MapSurface.vue`, `game/apps/web/src/components/NoSurface.vue`, `game/apps/web/src/components/OrbitHome.vue`, `game/apps/web/src/components/ResultMap.vue`, `game/apps/web/src/components/ResultView.vue`, `game/apps/web/src/components/RoundView.vue`, `game/apps/web/src/components/TrackView.vue`, `game/apps/web/src/env.d.ts`, `game/apps/web/src/lib/capability.ts`, `game/apps/web/src/lib/cesiumAssets.ts`, `game/apps/web/src/lib/connection.ts`, `game/apps/web/src/lib/credits.ts`, `game/apps/web/src/lib/mapStyle.ts`, `game/apps/web/src/lib/settings.ts`, `game/apps/web/src/lib/surface.ts`, `game/apps/web/src/stores/match.ts`, `game/apps/web/src/style.css`, `game/apps/web/src/tokens.css`, `game/apps/web/test/capability.test.ts`, `game/apps/web/test/result.test.ts`, `game/apps/web/test/store.test.ts`, `game/apps/web/test/tokens.test.ts`, `game/apps/web/vite.config.ts`, `game/docs/recon.md`, `game/e2e/classic.spec.ts`, `game/e2e/contrast.spec.ts`, `game/e2e/helpers.ts`, `game/e2e/light.spec.ts`, `game/e2e/orbit.spec.ts`, `game/package-lock.json`, `game/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/orbit-drop.ts`, `game/packages/core/src/orbit.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/orbit-drop.test.ts`, `game/packages/core/test/orbit.test.ts`, `game/packages/core/test/playlist.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/gev-kit/package.json`, `game/packages/gev-kit/src/globe.ts`, `game/packages/gev-kit/src/index.ts`, `game/packages/gev-kit/tsconfig.json`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/playwright.config.ts`, `game/scripts/e2e.mjs`, `game/tests/gev-boundary.test.ts`, `game/tests/readme.test.ts`, `game/tests/recon.test.ts`, `game/tests/repo-hygiene.test.ts`, `game/tests/workspace.test.ts`

## Plan — all

## Plan: OPENWORLD Goal 2a, the planet

Staffing: one worker (no subagents), session model.

### Design

- `game/packages/gev-kit`: the only importer of `gods-eye-view` (and Cesium), linked as `file:../../..`; `npm run setup`
  installs the root with `--omit=dev`, then `game/`. `tests/gev-boundary.test.ts` guards imports, published exports and
  untouched upstream files. `globe.ts` (Cesium through GEV's `application/viewer`) is dynamically imported.
- Contract (`packages/core`, `packages/proto`): `Clue` = `image | track` (tagged on `kind`), `Answer` = `place | country |
  choice | side`, `Guess` adds `choice` and `side`, `Round` carries its `answer`, its public `view` and its `credit`;
  a match is a playlist of minigame ids. Classic and Country Rush keep their scoring byte for byte.
- Orbit Drop: `core/src/orbit.ts` is a pure J2-secular Kepler propagator over TLE element sets (no dependencies);
  `core/src/orbit-drop.ts` picks a satellite from the private orbit pool, shifts the time randomly from the seed, and
  publishes only a list of past ground-track points plus "N minutes later". The server keeps name, catalogue number,
  element set and true time; the reveal sends the answer, the future path and the satellite's name.
- Server: playlist `start_match`, element sets for the home screen from a pool disjoint from the Orbit Drop pool
  (`GET /api/orbits`), orbit pool in `apps/server/data/orbits.json` (CelesTrak GP, frozen 2026-12-14).
- Bots: Orbit Drop error model, mostly along the track, shrinking with Elo; `sim --minigame orbit`.
- Web: shared tokens, intro card, `GuessSurface` with Cesium (lazy) and MapLibre-globe implementations, orbit home,
  descent reveal. Cesium assets are copied by a small Vite plugin; basemaps self-hosted in `apps/web/public/basemap`.
- Tests: vitest units, leak test, 2,000-match sim, Playwright e2e (globe, light mode, network check, contrast).

### Phases

1. gev-kit, setup script, boundary test.
2. Contract, playlist, Orbit Drop core, mixed-match test, bot policy and Orbit Drop simulation.
3. Server and proto for playlists and orbits, Orbit Drop leak test.
4. Web: look, globe, light mode, home, descent.
5. End to end, contrast, README and credits, full gate.

One plan for the whole goal (lean tier). Exact owned files:

- Phase 1: `game/package-lock.json`, `game/package.json`, `game/packages/gev-kit/package.json`, `game/packages/gev-kit/src/index.ts`, `game/packages/gev-kit/tsconfig.json`, `game/tests/gev-boundary.test.ts`
- Phase 2: `game/apps/bots/src/client.ts`, `game/apps/bots/src/sim-cli.ts`, `game/apps/bots/src/sim.ts`, `game/apps/bots/test/client.test.ts`, `game/apps/bots/test/orbit-sim.test.ts`, `game/apps/bots/test/persona.test.ts`, `game/apps/bots/test/sim.test.ts`, `game/packages/core/src/classic.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/orbit-drop.ts`, `game/packages/core/src/orbit.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/orbit-drop.test.ts`, `game/packages/core/test/orbit.test.ts`, `game/packages/core/test/playlist.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`
- Phase 3: `game/apps/server/data/orbits.json`, `game/apps/server/src/match.ts`, `game/apps/server/src/orbits.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/test/mixed.test.ts`, `game/apps/server/test/orbit-leak.test.ts`, `game/apps/server/test/orbits-route.test.ts`
- Phase 4: `game/apps/web/cesium-plugin.ts`, `game/apps/web/index.html`, `game/apps/web/package.json`, `game/apps/web/public/basemap/CREDITS.md`, `game/apps/web/public/basemap/black-marble.jpg`, `game/apps/web/public/basemap/blue-marble.jpg`, `game/apps/web/src/App.vue`, `game/apps/web/src/components/CountryPicker.vue`, `game/apps/web/src/components/CreditsView.vue`, `game/apps/web/src/components/FinalView.vue`, `game/apps/web/src/components/GlobeSurface.vue`, `game/apps/web/src/components/GuessMap.vue`, `game/apps/web/src/components/HomeView.vue`, `game/apps/web/src/components/IntroCard.vue`, `game/apps/web/src/components/MapSurface.vue`, `game/apps/web/src/components/NoSurface.vue`, `game/apps/web/src/components/OrbitHome.vue`, `game/apps/web/src/components/ResultMap.vue`, `game/apps/web/src/components/ResultView.vue`, `game/apps/web/src/components/RoundView.vue`, `game/apps/web/src/components/TrackView.vue`, `game/apps/web/src/env.d.ts`, `game/apps/web/src/lib/capability.ts`, `game/apps/web/src/lib/connection.ts`, `game/apps/web/src/lib/credits.ts`, `game/apps/web/src/lib/mapStyle.ts`, `game/apps/web/src/lib/orbits.ts`, `game/apps/web/src/lib/settings.ts`, `game/apps/web/src/lib/sun.ts`, `game/apps/web/src/lib/surface.ts`, `game/apps/web/src/main.ts`, `game/apps/web/src/stores/match.ts`, `game/apps/web/src/style.css`, `game/apps/web/src/tokens.css`, `game/apps/web/test/capability.test.ts`, `game/apps/web/test/orbits.test.ts`, `game/apps/web/test/result.test.ts`, `game/apps/web/test/store.test.ts`, `game/apps/web/test/sun.test.ts`, `game/apps/web/test/tokens.test.ts`, `game/apps/web/vite.config.ts`, `game/packages/gev-kit/src/globe.ts`, `game/packages/gev-kit/src/types.ts`
- Phase 5 (goal boundary): `game/README.md`, `game/apps/bots/src/client.ts`, `game/apps/bots/src/sim-cli.ts`, `game/apps/bots/src/sim.ts`, `game/apps/bots/test/client.test.ts`, `game/apps/bots/test/orbit-sim.test.ts`, `game/apps/bots/test/persona.test.ts`, `game/apps/bots/test/sim.test.ts`, `game/apps/server/data/orbits.json`, `game/apps/server/src/match.ts`, `game/apps/server/src/orbits.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/test/mixed.test.ts`, `game/apps/server/test/orbit-leak.test.ts`, `game/apps/server/test/orbits-route.test.ts`, `game/apps/web/cesium-plugin.ts`, `game/apps/web/index.html`, `game/apps/web/package.json`, `game/apps/web/public/basemap/CREDITS.md`, `game/apps/web/public/basemap/black-marble.jpg`, `game/apps/web/public/basemap/blue-marble.jpg`, `game/apps/web/src/App.vue`, `game/apps/web/src/components/CountryPicker.vue`, `game/apps/web/src/components/CreditsView.vue`, `game/apps/web/src/components/FinalView.vue`, `game/apps/web/src/components/GlobeSurface.vue`, `game/apps/web/src/components/GuessMap.vue`, `game/apps/web/src/components/HomeView.vue`, `game/apps/web/src/components/IntroCard.vue`, `game/apps/web/src/components/MapSurface.vue`, `game/apps/web/src/components/NoSurface.vue`, `game/apps/web/src/components/OrbitHome.vue`, `game/apps/web/src/components/ResultMap.vue`, `game/apps/web/src/components/ResultView.vue`, `game/apps/web/src/components/RoundView.vue`, `game/apps/web/src/components/TrackView.vue`, `game/apps/web/src/env.d.ts`, `game/apps/web/src/lib/capability.ts`, `game/apps/web/src/lib/connection.ts`, `game/apps/web/src/lib/credits.ts`, `game/apps/web/src/lib/mapStyle.ts`, `game/apps/web/src/lib/orbits.ts`, `game/apps/web/src/lib/settings.ts`, `game/apps/web/src/lib/sun.ts`, `game/apps/web/src/lib/surface.ts`, `game/apps/web/src/main.ts`, `game/apps/web/src/stores/match.ts`, `game/apps/web/src/style.css`, `game/apps/web/src/tokens.css`, `game/apps/web/test/capability.test.ts`, `game/apps/web/test/orbits.test.ts`, `game/apps/web/test/result.test.ts`, `game/apps/web/test/store.test.ts`, `game/apps/web/test/sun.test.ts`, `game/apps/web/test/tokens.test.ts`, `game/apps/web/vite.config.ts`, `game/docs/recon.md`, `game/e2e/classic.spec.ts`, `game/e2e/contrast.spec.ts`, `game/e2e/helpers.ts`, `game/e2e/light.spec.ts`, `game/e2e/orbit.spec.ts`, `game/package-lock.json`, `game/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/orbit-drop.ts`, `game/packages/core/src/orbit.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/orbit-drop.test.ts`, `game/packages/core/test/orbit.test.ts`, `game/packages/core/test/playlist.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/gev-kit/package.json`, `game/packages/gev-kit/src/globe.ts`, `game/packages/gev-kit/src/index.ts`, `game/packages/gev-kit/src/types.ts`, `game/packages/gev-kit/tsconfig.json`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/playwright.config.ts`, `game/scripts/e2e.mjs`, `game/tests/gev-boundary.test.ts`, `game/tests/readme.test.ts`, `game/tests/repo-hygiene.test.ts`, `game/tests/workspace.test.ts`

### Goal QA (lean: phases 1, 2, 3, 4, 5) — 2026-12-14

No mechanical QA findings.

## Closing note

### Unattended run, phases 5 — 2026-12-14

Accomplished:

- OW-2 phases 1, 2, 3, 4, 5: Contract widened to image/track clues and place/country/choice/side answers with a playlist of minigames
- OW-2 phases 1, 2, 3, 4, 5: Cesium globe via gev-kit, MapLibre light mode, orbit home, descent reveal, Orbit Drop with frozen element sets, bots and server leak test
- OW-2 phases 1, 2, 3, 4, 5: Playwright e2e, AA contrast check, README and credits
- Fresh-clone gate 20261214T090247Z-fresh-4ee2ae83 passed on 5908bcf4187f.
- Shipped OW-2 phases 1, 2, 3, 4, 5 (unattended run); source 03dfd1f788c4, executed tests, QA and fresh gate 20261214T090247Z-fresh-4ee2ae83 recorded; waiting for a person to review and promote.

Decisions:

- Own pure-TS J2 propagator for Orbit Drop (about 15 km from SGP4 over 24 h) so core stays pure
- Basemaps from NASA GIBS WMS since eoimages was unreachable
- Audit done inline: no subagent was available in the unattended run

Blockers:

- None open; 50 FPS and 'play again' are operator checks

Next:

- Operator checks FPS and play-again feel
- Review and promote the run branch

## Audit

Diff QA recorded: phase 5 `95ee32284725`

1. **pass**: `npm run setup` then `npm test` inside `game/` passes on a clean clone with Node 24. Goal 1's tests still pass; one may change only where this ticket changes what it describes (setup, contract, data files), and the commit says why. (game/tests/gev-boundary.test.ts checks setup and links; fresh-clone gate 20261214T085750Z-fresh-84eb64b9 ran setup, npm test (202 unit tests), e2e and builds, exit 0. Goal 1 tests changed only for the wider contract.)
2. **pass**: A test fails if any file outside `gev-kit` imports GEV, if `gev-kit` reaches past GEV's published exports, or if GEV's own files outside `game/` differ from the recorded upstream commit. (game/tests/gev-boundary.test.ts: import guard outside gev-kit, published-export check on gev-kit, and no diff against upstream.base. Passes in the gate.)
3. **pass**: Playwright, headless, installing the browser and what it needs itself, plays a full match of Classic and of Orbit Drop on the Cesium globe. It checks from a screenshot that the globe shows land and sea, and that the descent ends within 50 km of the answer. (game/e2e/classic.spec.ts and orbit.spec.ts play full matches on the Cesium globe in headless Chromium (SwiftShader); screenshot checks land and sea; descent error under 50 km. Ran green (4 tests for classic.spec, plus 11 e2e in the gate).)
4. **pass**: The same Classic match passes in light mode, and a network check shows that Cesium's code is not downloaded there. (game/e2e/light.spec.ts plays Classic in light mode and asserts no Cesium request on the network.)
5. **pass**: One test match mixes Classic, Country Rush and Orbit Drop rounds and finishes with correct scores. (game/apps/server/test/mixed.test.ts plays Classic, Country Rush and Orbit Drop in one match and checks the scores.)
6. **pass**: The leak test covers Orbit Drop: before the reveal, no match message, file name or network request holds the answer or what item 9 withholds, and the browser calls no address except the game's own server. (game/apps/server/test/orbit-leak.test.ts (messages, file names) and the e2e leak/network check in orbit.spec.ts which allows only the game's own origin.)
7. **pass**: 2,000 simulated matches of Orbit Drop finish without error, and stronger bots score higher on average. (game/apps/bots/test/orbit-sim.test.ts runs 2000 Orbit Drop matches without error; stronger bots score higher.)
8. **pass**: Text and buttons pass AA contrast in an automated check of the home, round and reveal screens. (game/e2e/contrast.spec.ts and tokens.test.ts check AA contrast on home, round and reveal; the orange button has dark text.)
9. **pass**: `game/README.md` stays under one page and says how to set up, play each game and switch to light mode. Every source is credited in the game, and no non-commercial GEV dataset is copied into `game/`. (game/README.md is 44 lines (tests/readme.test.ts); credits view and basemap/CREDITS.md credit every source; tests/repo-hygiene.test.ts shows no non-commercial GEV dataset in game/.)

Commands the auditor ran:

- `fresh gate: game setup, npm test, test:e2e, build`: pass, exit 0 (213 counted)
- `npm --prefix game run test:e2e -- game/e2e/classic.spec.ts`: 4 passed

Findings:

- Audit done inline by the implementing agent, not a separate auditor (no subagent available in this unattended run).: Disclosed; operator should review. 50 FPS and 'play again' are operator checks. Orbit Drop uses an own J2 propagator, about 15 km from SGP4 over 24 h.
