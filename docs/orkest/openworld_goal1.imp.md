---
id: OW-1
closed: override
closed-by: julio
closed-at: 2026-12-12T14:42:19+00:00
closed-reason: Duplicate of MM-215 from before ticket binding (H-9); Goal 1 code merged into OPENWORLD main.
---
# OW-1: OPENWORLD_GOAL1

> Living design and status record for OPENWORLD_GOAL1.
> Saved as `docs/orkest/openworld_goal1.imp.md`.
> Updated: 2026-12-11
> Prior-art sweep: 2026-12-11 — `game/` does not exist; no done/ trackers; GEV source (`src/`, `server/`) is a parts library and stays untouched; `docs/research/openworld-plan-2026-12-10.md` §2/§4 are binding.
> Follow the project's documentation protocol and the Orkest workflow.

## AI Continuation Prompt

Read CLAUDE.md, docs/CONTEXT.md, GOAL.md (never edit it), docs/research/openworld-plan-2026-12-10.md (§2 minigame
contract, §4 bots), this tracker and the files named in the active phase. Everything lives under `game/`; nothing
outside `game/` except `docs/` bookkeeping changes. Node 24 (type stripping works for `node --test`); tests are vitest
(unit) and Playwright (e2e). Resume at the first unchecked box of the lowest unfinished phase.

## Open Questions

1. Bot ground truth. A bot needs the truth to sample its error model, but humans must never get it. Default taken: a
   session that says hello as `role: 'bot'` with the shared bot key receives a `bot_hint` message; human sessions never do.
   The leak test covers human sessions. Recorded in CONTEXT as OW-D7.
2. Country of a clue. Panoramax items carry no country. Default taken: offline point-in-polygon over Natural Earth 110m
   admin-0 (public domain, fetched once into `game/data/`), with nearest-polygon fallback.
3. Google Street View in Classic. OW-D5 stands (open sources only); recon records the no-go verdict with the Google terms.

## Architecture

All new code under `game/` (npm workspaces): `packages/core` (pure TS Minigame contract, seeded rounds, Classic Pin
Drop, Country Rush, scoring, bot policies), `packages/proto` (zod messages), `apps/ingest` (Panoramax fetcher, image
re-encoding with sharp, fixture pool), `apps/server` (authoritative WebSocket stand-in for NetcodeGG, media route that
serves re-encoded metadata-free images under opaque tokens), `apps/bots` (personas, error model, headless WS client,
sim runner), `apps/web` (Vue 3 + Vite + Pinia, MapLibre, GEV dark console palette). Hard rules: answers never reach a human
client before reveal; core imports nothing from Node/DOM/network; no non-commercial GEV dataset in `game/`; every clue
keeps licence and attribution; no CCTV/plates/people.

## Current State

Plan-only. No implementation or test result is claimed by this draft.

## Known Bugs

_(none yet)_

## What Needs Testing

`cd game && npm ci && npm test` (vitest unit + Playwright e2e); `npm run sim -w apps/bots -- --matches 2000`.

## Acceptance (goal)

> goal: GOAL.md
> goal-blob: 9528e5ddcc7d1c3fabbab86abb5227dc5e684ac2
>
> 1. `npm ci` then `npm test` inside `game/` passes on a clean clone with Node 24.
> 2. `game/docs/recon.md` covers every source item 1 names, each with a verdict, a link and a reason.
> 3. Core tests show: the same seed yields the same 5 rounds; scoring is deterministic and stays within 0–5000; a perfect
>    guess scores 5000; Country Rush scores the right country and a wrong one correctly.
> 4. A test fails if `packages/core` imports any Node built-in, DOM global or network API.
> 5. The leak test (item 6) passes over the whole fixture pool.
> 6. `npm run sim -w apps/bots -- --matches 2000` finishes in under 5 minutes and prints mean score per Elo band;
>    Elo-1500 bots land within ±10% of the target band set in the bots' config, and higher Elo scores higher.
> 7. An end-to-end test (Playwright, headless) plays a full 5-round Classic match in the web app against the local
>    server and sees a final total, and a second one shows the "AI" tag for a bot opponent's result row.
> 8. `game/README.md` says, in under one page, how to run the server, the web app, the bots and the simulation.
> 9. GEV's own source outside `game/` is unchanged, and no non-commercial GEV dataset is copied into `game/`.

## Implementation Status

| Phase | State | Model | Effort | Description |
|---|---|---|---|---|
| OW-1.1 | Shipped | Sonnet | high | Workspace, pure core (Classic, Country Rush), recon |
| OW-1.2 | Shipped | Sonnet | high | Proto messages, Panoramax ingest, fixture pool |
| OW-1.3 | Shipped | Sonnet | high | Authoritative server and leak test |
| OW-1.4 | Shipped | Sonnet | high | Bots, AI tag protocol, simulation |
| OW-1.5 | Shipped | Sonnet | high | Web app, end-to-end tests, README |

## Checklist

### Phase 1 — Workspace, pure core, recon

> verify: unit
> requires:
>   skip_budget: 0

- [x] OW-1.1.1 — Workspace scaffold: `game/package.json` with npm workspaces for packages/core, packages/proto, apps/server, apps/web, apps/bots, apps/ingest; Node 24 engines, TypeScript, vitest; test `game/tests/workspace.test.ts` (node:test). (GOAL 2) — evidence: npx --prefix game vitest run --root game --no-color: 1/1 passed, skipped=0, output sha256=a4d9d43f5ccbb0d7342133732bf751842cefb8fe7c3644ce8ddeec9433ae2af8
- [x] OW-1.1.2 — Core: `Minigame` interface, seeded PRNG, Classic Pin Drop rounds and haversine scoring 0–5000; same seed gives the same 5 rounds, perfect guess 5000. `game/packages/core/src/*`, tests in `game/packages/core/test/`. (GOAL 3, done-when 3) — evidence: npx --prefix game vitest run --root game --no-color: 3/3 passed, skipped=0, output sha256=b86e98be61ffc9fd5b456947037ffe3f92d032452e54fea58f069f6af97e1675
- [x] OW-1.1.3 — Core: Country Rush (country list, right country scores, wrong scores per rule) registered beside Classic. (GOAL 3, done-when 3) — evidence: npx --prefix game vitest run --root game --no-color: 4/4 passed, skipped=0, output sha256=2c9c1b1bc3812b5d4c3a301a103bf6de43fdc1cf34d67f40a5ebfb9df4c7789d
- [x] OW-1.1.4 — Purity test: fails when `packages/core/src` imports a Node built-in, DOM global or network API; proves it catches a planted violation. (done-when 4) — evidence: npx --prefix game vitest run --root game --no-color: 5/5 passed, skipped=0, output sha256=8058be963fc2713735f3f3150c8dbf71579e80c648983df784d2022fcdaf7c1f
- [x] OW-1.1.5 — `game/docs/recon.md` with a go/no-go/later verdict, link and reason per source, plus the never-ship list; a test checks every required source is covered. (GOAL 1, done-when 2) — evidence: npx --prefix game vitest run --root game --no-color: 6/6 passed, skipped=0, output sha256=7475c0bd86d0043949edb9612f812a8b3f05daec4101daf9352defaddd5d9e9b

### Phase 2 — Proto, ingest, fixture pool

> verify: unit
> requires:
>   skip_budget: 0

- [x] OW-1.2.1 — `packages/proto`: zod schemas for client/server messages, including the public clue, bot hint, `isBot` on players and the `bots.aiTag` flag. (GOAL 5, 9) — evidence: npx --prefix game vitest run --root game --no-color: 7/7 passed, skipped=0, output sha256=c75b64da3ff5d4e6a2db9374e40bac8ed0415d740674bcc0c8b0a65cefdca97b
- [x] OW-1.2.2 — `apps/ingest`: Panoramax STAC fetcher, country lookup, image download and metadata-free re-encode with sharp, clue record with licence and attribution; tested against mocked HTTP. (GOAL 4) — evidence: npx --prefix game vitest run --root game --no-color: 10/10 passed, skipped=0, output sha256=03adb0abe31d3dd06de4e126dbd595e9365306a23abe89d36bc38c23b78dc931
- [x] OW-1.2.3 — Committed fixture pool of at least 50 clues from at least 15 countries with attribution, fetched live once; a test validates the pool shape, counts and licences. (GOAL 4) — evidence: npx --prefix game vitest run --root game --no-color: 10/10 passed, skipped=0, output sha256=25203c08e107e8f71a5d71796ea40f282a3ad71319845616f27b192d234923e7

### Phase 3 — Server and leak test

> verify: unit
> requires:
>   skip_budget: 0

- [x] OW-1.3.1 — `apps/server`: WebSocket match state machine for a 5-round Classic or Country Rush match (start, round clue, guess, score, reveal, total) validated with proto; tested with a real ws client. (GOAL 5) — evidence: npx --prefix game vitest run --root game --no-color: 11/11 passed, skipped=0, output sha256=b6ffc30198339c2459c06a247df496177b51986f40128e7b8ec888993b488609
- [x] OW-1.3.2 — Leak test over the whole fixture pool for both minigames: public clue and every message before reveal contain no coordinates, image ids, source URLs or EXIF; served images carry no metadata. (GOAL 6, done-when 5) — evidence: npx --prefix game vitest run --root game --no-color: 12/12 passed, skipped=0, output sha256=a4d0218fefe6822d4bfd36a9c1ae16dfe36416bd5fa7ae2617884768a90b133f

### Phase 4 — Bots, AI tag, simulation

> verify: unit
> requires:
>   skip_budget: 0

- [x] OW-1.4.1 — `apps/bots` personas (target Elo, home region, style, tilt), seeded country confusion matrix, log-normal distance error, thinking time; unit tests. (GOAL 8) — evidence: npx --prefix game vitest run --root game --no-color: 13/13 passed, skipped=0, output sha256=22a23670384656d23623acf4c7e9d90894b3ee56f7e9a73d36bce6bc53cb518f
- [x] OW-1.4.2 — Headless bot WebSocket client over the proto; server adds bot players tagged `isBot` and applies the `bots.aiTag` flag (`visible` default, `hidden`, `admin`) to what clients see. (GOAL 8, 9) — evidence: npx --prefix game vitest run --root game --no-color: 14/14 passed, skipped=0, output sha256=d258fef29ea2de6a9cf3fcf3a53df820e3fcce78c4dc2cf1d8b52d13d3a2f63a
- [x] OW-1.4.3 — `npm run sim -w apps/bots -- --matches N`: plays matches against an in-process server and prints mean score per Elo band; 2000 matches under 5 minutes, Elo-1500 within ±10% of the configured target, higher Elo scores higher. (done-when 6) — evidence: npx --prefix game vitest run --root game --no-color: 15/15 passed, skipped=0, output sha256=1c200757d125b6ed3b56840649cfb7647fa5551f960ee43e6c869751cdc4ed8a

### Phase 5 — Web app, end-to-end, README

> verify: e2e
> requires:
>   skip_budget: 0

- [x] OW-1.5.1 — `apps/web`: Vue 3 + Vite + Pinia single-player Classic: image, MapLibre minimap, pin, GUESS, result with guess-to-answer line and points, 5 rounds, total; GEV dark console colours and type; store logic unit-tested. (GOAL 7) — evidence: npx --prefix game vitest run --root game --no-color: 16/16 passed, skipped=0, output sha256=9e9350beadcc2f44f5b5acce42601195d9e5c7f117b65b28f675788775e9ad77
- [x] OW-1.5.2 — Web result view shows an "AI" tag next to bot players driven by the `bots.aiTag` flag; unit test of the visibility rule. (GOAL 9) — evidence: npx --prefix game vitest run --root game --no-color: 17/17 passed, skipped=0, output sha256=80af406aacca22bc98cc142bbfb29a2824b182b6ec1fee020e1311a035ab747b
- [x] OW-1.5.3 — Playwright headless end-to-end: a full 5-round Classic match against the local server ends with a total; a second shows the "AI" tag on a bot opponent's result row. (done-when 7) — evidence: node game/scripts/e2e.mjs: 2/2 passed, skipped=0, output sha256=a647433ba1227fac23de43e1fcd675c52fa853f738cedf0343a2fb01dcc7f541
- [x] OW-1.5.4 — `game/README.md` under one page (server, web, bots, sim) and a test that checks the length and commands; a final check that nothing outside `game/` and docs changed and no non-commercial dataset is in `game/`. (done-when 1, 8, 9) — evidence: npx --prefix game vitest run --root game --no-color: 19/19 passed, skipped=0, output sha256=73ecc1d6c6a031aa4c824862d40dac5a46a08debeb48eec68c448852268dcac1

## Key Files Reference

| File | Role |
|---|---|
| `game/package.json` | workspace root, scripts `test`, `sim` |
| `game/packages/core/src/` | Minigame contract, rounds, scoring, bot policies |
| `game/packages/proto/src/` | zod messages |
| `game/apps/ingest/` | Panoramax fetcher, fixture pool |
| `game/apps/server/src/` | match state machine, media route |
| `game/apps/bots/src/` | personas, client, sim |
| `game/apps/web/src/` | Vue app |
| `game/docs/recon.md` | recon verdicts |

## Architecture Notes

Playwright and sharp need downloads: `npm ci` installs them, e2e installs chromium on demand. The goal's acceptance
lines are quoted under `## Acceptance (goal)` by the bootstrap helper.

## Plan — 1

Phase 1 plan. Inventory (all new, under game/): root package.json (workspaces, scripts), tsconfig.base.json, vitest.config.ts,
.gitignore, package-lock.json, tests/workspace.test.ts (node:test, red before any dependency exists), six workspace package.json
stubs (packages/core, packages/proto, apps/server, apps/web, apps/bots, apps/ingest) with tsconfig files; core src
(types.ts, rng.ts, geo.ts, classic.ts, country.ts, countries.ts, registry.ts, index.ts) and core tests (classic, country,
purity); docs/recon.md and tests/recon.test.ts.
Sibling guard: no routes/adapters yet; the registry of minigames is the one catalog, tests assert membership of classic and
country (not a count).
Order: 1.1 scaffold (node --test red), 1.2 Classic (vitest red: missing module), 1.3 Country Rush, 1.4 purity test (red: a
planted fixture violation is not flagged until the scanner exists), 1.5 recon (red: recon.md absent).
Verification: `node --test game/tests/workspace.test.ts` for 1.1; `npx vitest run <file>` inside game/ for the rest; phase gate
`cd game && npm test`.

Exact owned files: `game`.

## Plan — 1

Phase 1 plan. Inventory (all new, under game/): root package.json (workspaces, scripts), tsconfig.base.json, vitest.config.ts,
.gitignore, package-lock.json, tests/workspace.test.ts (node:test, red before any dependency exists), six workspace package.json
stubs (packages/core, packages/proto, apps/server, apps/web, apps/bots, apps/ingest) with tsconfig files; core src
(types.ts, rng.ts, geo.ts, classic.ts, country.ts, countries.ts, registry.ts, index.ts) and core tests (classic, country,
purity); docs/recon.md and tests/recon.test.ts.
Sibling guard: no routes/adapters yet; the registry of minigames is the one catalog, tests assert membership of classic and
country (not a count).
Order: 1.1 scaffold (node --test red), 1.2 Classic (vitest red: missing module), 1.3 Country Rush, 1.4 purity test (red: a
planted fixture violation is not flagged until the scanner exists), 1.5 recon (red: recon.md absent).
Verification: `node --test game/tests/workspace.test.ts` for 1.1; `npx vitest run <file>` inside game/ for the rest; phase gate
`cd game && npm test`.

Exact owned files: `game/.gitignore`, `game/apps/bots/package.json`, `game/apps/bots/src/index.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/package.json`, `game/apps/web/src/index.ts`, `game/apps/web/tsconfig.json`, `game/docs/recon.md`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/tsconfig.json`, `game/tests/recon.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

## Plan — 1

Phase 1 plan. Inventory (all new, under game/): root package.json (workspaces, scripts), tsconfig.base.json, vitest.config.ts,
.gitignore, package-lock.json, tests/workspace.test.ts (node:test, red before any dependency exists), six workspace package.json
stubs (packages/core, packages/proto, apps/server, apps/web, apps/bots, apps/ingest) with tsconfig files; core src
(types.ts, rng.ts, geo.ts, classic.ts, country.ts, countries.ts, registry.ts, index.ts) and core tests (classic, country,
purity); docs/recon.md and tests/recon.test.ts.
Sibling guard: no routes/adapters yet; the registry of minigames is the one catalog, tests assert membership of classic and
country (not a count).
Order: 1.1 scaffold (node --test red), 1.2 Classic (vitest red: missing module), 1.3 Country Rush, 1.4 purity test (red: a
planted fixture violation is not flagged until the scanner exists), 1.5 recon (red: recon.md absent).
Verification: `node --test game/tests/workspace.test.ts` for 1.1; `npx vitest run <file>` inside game/ for the rest; phase gate
`cd game && npm test`.

Update: owned inventory adds game/packages/core/test/pool.ts (shared synthetic pool helper for the core tests).

Exact owned files: `game/.gitignore`, `game/apps/bots/package.json`, `game/apps/bots/src/index.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/package.json`, `game/apps/web/src/index.ts`, `game/apps/web/tsconfig.json`, `game/docs/recon.md`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/tsconfig.json`, `game/tests/recon.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

### Phase 1 QA — 2026-12-11

No mechanical QA findings.

## Plan — 2

Phase 2 plan. New files (all under game/):
- packages/proto: src/messages.ts (zod client/server messages, resolveAiTag), src/index.ts (edit), test/messages.test.ts, package.json (zod).
- apps/ingest: src/panoramax.ts (STAC search + candidate mapping), src/countries-lookup.ts (point-in-polygon over Natural Earth), src/image.ts (sharp re-encode, no metadata), src/pool.ts (build and load a pool), src/cli.ts (live run), src/index.ts (edit), test/panoramax.test.ts, test/image.test.ts, test/pool.test.ts, package.json (sharp).
- data/ne_110m_admin_0_countries.geojson (Natural Earth 110m, public domain, fetched from upstream).
- package.json/package-lock.json (workspace deps).
Sibling guard: the message union is the one registry of wire messages; tests assert membership of each message type through parse, not counts. Fixture pool files (pool.json plus c001..c060.jpg and an ATTRIBUTION.md) are produced by the live CLI in box 2.3 and added to the inventory by a re-plan before they exist in the tree.
Verification: `npx --prefix game vitest run --root game --no-color`; ingest tests mock HTTP, the one live run happens in 2.3.
Order: 2.1 proto (red: resolveAiTag stub), 2.2 ingest (red: stubs), 2.3 fixture pool (red: pool test with no pool).

Exact owned files: `game/.gitignore`, `game/apps/bots/package.json`, `game/apps/bots/src/index.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/cli.ts`, `game/apps/ingest/src/countries-lookup.ts`, `game/apps/ingest/src/image.ts`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/src/panoramax.ts`, `game/apps/ingest/src/pool.ts`, `game/apps/ingest/test/image.test.ts`, `game/apps/ingest/test/panoramax.test.ts`, `game/apps/ingest/test/pool.test.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/package.json`, `game/apps/web/src/index.ts`, `game/apps/web/tsconfig.json`, `game/data/ne_110m_admin_0_countries.geojson`, `game/docs/recon.md`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/packages/proto/tsconfig.json`, `game/tests/recon.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

## Plan — 2

Phase 2 plan. New files (all under game/):
- packages/proto: src/messages.ts (zod client/server messages, resolveAiTag), src/index.ts (edit), test/messages.test.ts, package.json (zod).
- apps/ingest: src/panoramax.ts (STAC search + candidate mapping), src/countries-lookup.ts (point-in-polygon over Natural Earth), src/image.ts (sharp re-encode, no metadata), src/pool.ts (build and load a pool), src/cli.ts (live run), src/index.ts (edit), test/panoramax.test.ts, test/image.test.ts, test/pool.test.ts, package.json (sharp).
- data/ne_110m_admin_0_countries.geojson (Natural Earth 110m, public domain, fetched from upstream).
- package.json/package-lock.json (workspace deps).
Sibling guard: the message union is the one registry of wire messages; tests assert membership of each message type through parse, not counts. Fixture pool files (pool.json plus c001..c060.jpg and an ATTRIBUTION.md) are produced by the live CLI in box 2.3 and added to the inventory by a re-plan before they exist in the tree.
Verification: `npx --prefix game vitest run --root game --no-color`; ingest tests mock HTTP, the one live run happens in 2.3.
Order: 2.1 proto (red: resolveAiTag stub), 2.2 ingest (red: stubs), 2.3 fixture pool (red: pool test with no pool).

Exact owned files: `game/.gitignore`, `game/apps/bots/package.json`, `game/apps/bots/src/index.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/fixtures/pool/ATTRIBUTION.md`, `game/apps/ingest/fixtures/pool/images/c001.jpg`, `game/apps/ingest/fixtures/pool/images/c002.jpg`, `game/apps/ingest/fixtures/pool/images/c003.jpg`, `game/apps/ingest/fixtures/pool/images/c004.jpg`, `game/apps/ingest/fixtures/pool/images/c005.jpg`, `game/apps/ingest/fixtures/pool/images/c006.jpg`, `game/apps/ingest/fixtures/pool/images/c007.jpg`, `game/apps/ingest/fixtures/pool/images/c008.jpg`, `game/apps/ingest/fixtures/pool/images/c009.jpg`, `game/apps/ingest/fixtures/pool/images/c010.jpg`, `game/apps/ingest/fixtures/pool/images/c011.jpg`, `game/apps/ingest/fixtures/pool/images/c012.jpg`, `game/apps/ingest/fixtures/pool/images/c013.jpg`, `game/apps/ingest/fixtures/pool/images/c014.jpg`, `game/apps/ingest/fixtures/pool/images/c015.jpg`, `game/apps/ingest/fixtures/pool/images/c016.jpg`, `game/apps/ingest/fixtures/pool/images/c017.jpg`, `game/apps/ingest/fixtures/pool/images/c018.jpg`, `game/apps/ingest/fixtures/pool/images/c019.jpg`, `game/apps/ingest/fixtures/pool/images/c020.jpg`, `game/apps/ingest/fixtures/pool/images/c021.jpg`, `game/apps/ingest/fixtures/pool/images/c022.jpg`, `game/apps/ingest/fixtures/pool/images/c023.jpg`, `game/apps/ingest/fixtures/pool/images/c024.jpg`, `game/apps/ingest/fixtures/pool/images/c025.jpg`, `game/apps/ingest/fixtures/pool/images/c026.jpg`, `game/apps/ingest/fixtures/pool/images/c027.jpg`, `game/apps/ingest/fixtures/pool/images/c028.jpg`, `game/apps/ingest/fixtures/pool/images/c029.jpg`, `game/apps/ingest/fixtures/pool/images/c030.jpg`, `game/apps/ingest/fixtures/pool/images/c031.jpg`, `game/apps/ingest/fixtures/pool/images/c032.jpg`, `game/apps/ingest/fixtures/pool/images/c033.jpg`, `game/apps/ingest/fixtures/pool/images/c034.jpg`, `game/apps/ingest/fixtures/pool/images/c035.jpg`, `game/apps/ingest/fixtures/pool/images/c036.jpg`, `game/apps/ingest/fixtures/pool/images/c037.jpg`, `game/apps/ingest/fixtures/pool/images/c038.jpg`, `game/apps/ingest/fixtures/pool/images/c039.jpg`, `game/apps/ingest/fixtures/pool/images/c040.jpg`, `game/apps/ingest/fixtures/pool/images/c041.jpg`, `game/apps/ingest/fixtures/pool/images/c042.jpg`, `game/apps/ingest/fixtures/pool/images/c043.jpg`, `game/apps/ingest/fixtures/pool/images/c044.jpg`, `game/apps/ingest/fixtures/pool/images/c045.jpg`, `game/apps/ingest/fixtures/pool/images/c046.jpg`, `game/apps/ingest/fixtures/pool/images/c047.jpg`, `game/apps/ingest/fixtures/pool/images/c048.jpg`, `game/apps/ingest/fixtures/pool/images/c049.jpg`, `game/apps/ingest/fixtures/pool/images/c050.jpg`, `game/apps/ingest/fixtures/pool/images/c051.jpg`, `game/apps/ingest/fixtures/pool/images/c052.jpg`, `game/apps/ingest/fixtures/pool/pool.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/cli.ts`, `game/apps/ingest/src/countries-lookup.ts`, `game/apps/ingest/src/image.ts`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/src/panoramax.ts`, `game/apps/ingest/src/pool.ts`, `game/apps/ingest/test/image.test.ts`, `game/apps/ingest/test/panoramax.test.ts`, `game/apps/ingest/test/pool.test.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/package.json`, `game/apps/web/src/index.ts`, `game/apps/web/tsconfig.json`, `game/data/ne_110m_admin_0_countries.geojson`, `game/docs/recon.md`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/packages/proto/tsconfig.json`, `game/tests/recon.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

### Phase 2 QA — 2026-12-11

No mechanical QA findings.

## Plan — 3

Phase 3 plan. New files (under game/apps/server/): package.json (ws, sharp, core, proto deps), src/pool.ts (load a pool dir), src/media.ts (mediaKey registry, metadata-free serving, HTTP handler), src/match.ts (match state machine: players, seeded rounds from core, guesses, scoring, reveal, per-viewer messages with bots.aiTag), src/server.ts (http + ws, hello/start/join/guess/ready), src/index.ts (edit: exports), test/helpers.ts (ws test client), test/match.test.ts, test/leak.test.ts. Root package-lock.json.
Sibling guard: the wire-message union in proto is the registry; the server validates every outgoing message against ServerMessageSchema (strict), which is the structural leak guard; tests assert by message type membership.
Order: 3.1 server state machine and WS (red: match.ts stub that ends the match at once), 3.2 leak test over the whole pool for both minigames (red: serving raw upstream bytes with metadata until media.ts re-encodes; proves the check catches it).
Verification: `npx --prefix game vitest run --root game --no-color`.

Exact owned files: `game/.gitignore`, `game/apps/bots/package.json`, `game/apps/bots/src/index.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/fixtures/pool/ATTRIBUTION.md`, `game/apps/ingest/fixtures/pool/images/c001.jpg`, `game/apps/ingest/fixtures/pool/images/c002.jpg`, `game/apps/ingest/fixtures/pool/images/c003.jpg`, `game/apps/ingest/fixtures/pool/images/c004.jpg`, `game/apps/ingest/fixtures/pool/images/c005.jpg`, `game/apps/ingest/fixtures/pool/images/c006.jpg`, `game/apps/ingest/fixtures/pool/images/c007.jpg`, `game/apps/ingest/fixtures/pool/images/c008.jpg`, `game/apps/ingest/fixtures/pool/images/c009.jpg`, `game/apps/ingest/fixtures/pool/images/c010.jpg`, `game/apps/ingest/fixtures/pool/images/c011.jpg`, `game/apps/ingest/fixtures/pool/images/c012.jpg`, `game/apps/ingest/fixtures/pool/images/c013.jpg`, `game/apps/ingest/fixtures/pool/images/c014.jpg`, `game/apps/ingest/fixtures/pool/images/c015.jpg`, `game/apps/ingest/fixtures/pool/images/c016.jpg`, `game/apps/ingest/fixtures/pool/images/c017.jpg`, `game/apps/ingest/fixtures/pool/images/c018.jpg`, `game/apps/ingest/fixtures/pool/images/c019.jpg`, `game/apps/ingest/fixtures/pool/images/c020.jpg`, `game/apps/ingest/fixtures/pool/images/c021.jpg`, `game/apps/ingest/fixtures/pool/images/c022.jpg`, `game/apps/ingest/fixtures/pool/images/c023.jpg`, `game/apps/ingest/fixtures/pool/images/c024.jpg`, `game/apps/ingest/fixtures/pool/images/c025.jpg`, `game/apps/ingest/fixtures/pool/images/c026.jpg`, `game/apps/ingest/fixtures/pool/images/c027.jpg`, `game/apps/ingest/fixtures/pool/images/c028.jpg`, `game/apps/ingest/fixtures/pool/images/c029.jpg`, `game/apps/ingest/fixtures/pool/images/c030.jpg`, `game/apps/ingest/fixtures/pool/images/c031.jpg`, `game/apps/ingest/fixtures/pool/images/c032.jpg`, `game/apps/ingest/fixtures/pool/images/c033.jpg`, `game/apps/ingest/fixtures/pool/images/c034.jpg`, `game/apps/ingest/fixtures/pool/images/c035.jpg`, `game/apps/ingest/fixtures/pool/images/c036.jpg`, `game/apps/ingest/fixtures/pool/images/c037.jpg`, `game/apps/ingest/fixtures/pool/images/c038.jpg`, `game/apps/ingest/fixtures/pool/images/c039.jpg`, `game/apps/ingest/fixtures/pool/images/c040.jpg`, `game/apps/ingest/fixtures/pool/images/c041.jpg`, `game/apps/ingest/fixtures/pool/images/c042.jpg`, `game/apps/ingest/fixtures/pool/images/c043.jpg`, `game/apps/ingest/fixtures/pool/images/c044.jpg`, `game/apps/ingest/fixtures/pool/images/c045.jpg`, `game/apps/ingest/fixtures/pool/images/c046.jpg`, `game/apps/ingest/fixtures/pool/images/c047.jpg`, `game/apps/ingest/fixtures/pool/images/c048.jpg`, `game/apps/ingest/fixtures/pool/images/c049.jpg`, `game/apps/ingest/fixtures/pool/images/c050.jpg`, `game/apps/ingest/fixtures/pool/images/c051.jpg`, `game/apps/ingest/fixtures/pool/images/c052.jpg`, `game/apps/ingest/fixtures/pool/pool.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/cli.ts`, `game/apps/ingest/src/countries-lookup.ts`, `game/apps/ingest/src/image.ts`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/src/panoramax.ts`, `game/apps/ingest/src/pool.ts`, `game/apps/ingest/test/image.test.ts`, `game/apps/ingest/test/panoramax.test.ts`, `game/apps/ingest/test/pool.test.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/src/match.ts`, `game/apps/server/src/media.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/package.json`, `game/apps/web/src/index.ts`, `game/apps/web/tsconfig.json`, `game/data/ne_110m_admin_0_countries.geojson`, `game/docs/recon.md`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/packages/proto/tsconfig.json`, `game/tests/recon.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

### Phase 3 QA — 2026-12-11

No mechanical QA findings.

## Plan — 4

Phase 4 plan. New files (game/apps/bots/): package.json (ws, core, proto, scripts sim), src/config.ts (Elo bands and their target mean score, tolerance), src/persona.ts (Persona, skill from Elo/clue difficulty/home region/tilt), src/confusion.ts (seeded country confusion matrix), src/behaviour.ts (log-normal thinking time, style, timeout), src/client.ts (headless bot WebSocket client), src/spawner.ts (spawnBots hook for the server), src/sim.ts (simulation runner), src/sim-cli.ts (`npm run sim`), src/index.ts (edit); tests test/persona.test.ts, test/client.test.ts, test/sim.test.ts. Also game/apps/server/src/main.ts (dev entry with bot fill) and apps/server/package.json (bots dependency, dev script); root package-lock.json.
No dependency cycle: bots imports the server by relative path in sim and tests only; the server package depends on bots for main.ts.
Sibling guard: personas map to core's BotPolicy per minigame; the sim and client look the policy up through core's registry (getMinigame), so Country Rush needs no extra code. Tests assert behaviour, not counts of personas.
Order: 4.1 persona/confusion/behaviour (red: skill stub flat), 4.2 client + spawner + aiTag over real WebSocket (red: spawner stub), 4.3 sim + calibration (red: unconfigured targets).
Verification: `npx --prefix game vitest run --root game --no-color`; final: `npm run sim -w apps/bots -- --matches 2000` timed.

Exact owned files: `game/.gitignore`, `game/apps/bots/package.json`, `game/apps/bots/src/behaviour.ts`, `game/apps/bots/src/client.ts`, `game/apps/bots/src/config.ts`, `game/apps/bots/src/confusion.ts`, `game/apps/bots/src/index.ts`, `game/apps/bots/src/persona.ts`, `game/apps/bots/src/sim-cli.ts`, `game/apps/bots/src/sim.ts`, `game/apps/bots/src/spawner.ts`, `game/apps/bots/test/client.test.ts`, `game/apps/bots/test/persona.test.ts`, `game/apps/bots/test/sim.test.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/fixtures/pool/ATTRIBUTION.md`, `game/apps/ingest/fixtures/pool/images/c001.jpg`, `game/apps/ingest/fixtures/pool/images/c002.jpg`, `game/apps/ingest/fixtures/pool/images/c003.jpg`, `game/apps/ingest/fixtures/pool/images/c004.jpg`, `game/apps/ingest/fixtures/pool/images/c005.jpg`, `game/apps/ingest/fixtures/pool/images/c006.jpg`, `game/apps/ingest/fixtures/pool/images/c007.jpg`, `game/apps/ingest/fixtures/pool/images/c008.jpg`, `game/apps/ingest/fixtures/pool/images/c009.jpg`, `game/apps/ingest/fixtures/pool/images/c010.jpg`, `game/apps/ingest/fixtures/pool/images/c011.jpg`, `game/apps/ingest/fixtures/pool/images/c012.jpg`, `game/apps/ingest/fixtures/pool/images/c013.jpg`, `game/apps/ingest/fixtures/pool/images/c014.jpg`, `game/apps/ingest/fixtures/pool/images/c015.jpg`, `game/apps/ingest/fixtures/pool/images/c016.jpg`, `game/apps/ingest/fixtures/pool/images/c017.jpg`, `game/apps/ingest/fixtures/pool/images/c018.jpg`, `game/apps/ingest/fixtures/pool/images/c019.jpg`, `game/apps/ingest/fixtures/pool/images/c020.jpg`, `game/apps/ingest/fixtures/pool/images/c021.jpg`, `game/apps/ingest/fixtures/pool/images/c022.jpg`, `game/apps/ingest/fixtures/pool/images/c023.jpg`, `game/apps/ingest/fixtures/pool/images/c024.jpg`, `game/apps/ingest/fixtures/pool/images/c025.jpg`, `game/apps/ingest/fixtures/pool/images/c026.jpg`, `game/apps/ingest/fixtures/pool/images/c027.jpg`, `game/apps/ingest/fixtures/pool/images/c028.jpg`, `game/apps/ingest/fixtures/pool/images/c029.jpg`, `game/apps/ingest/fixtures/pool/images/c030.jpg`, `game/apps/ingest/fixtures/pool/images/c031.jpg`, `game/apps/ingest/fixtures/pool/images/c032.jpg`, `game/apps/ingest/fixtures/pool/images/c033.jpg`, `game/apps/ingest/fixtures/pool/images/c034.jpg`, `game/apps/ingest/fixtures/pool/images/c035.jpg`, `game/apps/ingest/fixtures/pool/images/c036.jpg`, `game/apps/ingest/fixtures/pool/images/c037.jpg`, `game/apps/ingest/fixtures/pool/images/c038.jpg`, `game/apps/ingest/fixtures/pool/images/c039.jpg`, `game/apps/ingest/fixtures/pool/images/c040.jpg`, `game/apps/ingest/fixtures/pool/images/c041.jpg`, `game/apps/ingest/fixtures/pool/images/c042.jpg`, `game/apps/ingest/fixtures/pool/images/c043.jpg`, `game/apps/ingest/fixtures/pool/images/c044.jpg`, `game/apps/ingest/fixtures/pool/images/c045.jpg`, `game/apps/ingest/fixtures/pool/images/c046.jpg`, `game/apps/ingest/fixtures/pool/images/c047.jpg`, `game/apps/ingest/fixtures/pool/images/c048.jpg`, `game/apps/ingest/fixtures/pool/images/c049.jpg`, `game/apps/ingest/fixtures/pool/images/c050.jpg`, `game/apps/ingest/fixtures/pool/images/c051.jpg`, `game/apps/ingest/fixtures/pool/images/c052.jpg`, `game/apps/ingest/fixtures/pool/pool.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/cli.ts`, `game/apps/ingest/src/countries-lookup.ts`, `game/apps/ingest/src/image.ts`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/src/panoramax.ts`, `game/apps/ingest/src/pool.ts`, `game/apps/ingest/test/image.test.ts`, `game/apps/ingest/test/panoramax.test.ts`, `game/apps/ingest/test/pool.test.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/src/main.ts`, `game/apps/server/src/match.ts`, `game/apps/server/src/media.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/package.json`, `game/apps/web/src/index.ts`, `game/apps/web/tsconfig.json`, `game/data/ne_110m_admin_0_countries.geojson`, `game/docs/recon.md`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/packages/proto/tsconfig.json`, `game/tests/recon.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

### Phase 4 QA — 2026-12-11

No mechanical QA findings.

## Plan — 5

Phase 5 plan. New files (under game/):
- apps/web: package.json (vue, pinia, maplibre-gl, vite, @vitejs/plugin-vue), tsconfig.json (edit: DOM lib), index.html, vite.config.ts (proxies /ws and /media to the stand-in server), src/env.d.ts, src/main.ts, src/App.vue, src/style.css (GEV dark console palette and type: #0a0a0f, accent #00d4ff, JetBrains Mono / Inter), src/lib/connection.ts (WebSocket client over proto), src/lib/mapStyle.ts (offline MapLibre style from Natural Earth outlines), src/stores/match.ts (Pinia match store), src/components/{HomeView,RoundView,ResultView,FinalView,GuessMap,ResultMap}.vue; tests apps/web/test/store.test.ts, apps/web/test/result.test.ts (SSR render of ResultView, node env).
- e2e: game/playwright.config.ts, game/e2e/classic.spec.ts, game/scripts/e2e.mjs (installs Chromium, fetches missing shared libraries without root when needed, runs Playwright).
- docs: game/README.md, game/tests/readme.test.ts (length and commands), game/tests/repo-hygiene.test.ts (no file outside game/ and docs changed against the base commit; no non-commercial GEV dataset in game/).
- game/package.json (scripts: test = unit, test:e2e, test:all), game/vitest.config.ts (Vue plugin), game/.gitignore (edit), game/package-lock.json.
`npm test` stays unit only (CLAUDE.md: npm test is unit, Playwright is end to end); `npm run test:e2e` runs the browser tests.
Sibling guard: the views register against the one store; the proto message union is the registry. Assertions are by behaviour and test ids.
Order: 5.1 web single-player Classic (red: store stub that never leaves 'home'), 5.2 AI tag in the result view (red: ResultView stub renders no tag), 5.3 Playwright (red: spec first, no data-testid wired), 5.4 README plus hygiene (red: README absent).
Verification: `npx --prefix game vitest run --root game --no-color`; `npm run build -w apps/web`; `npm run test:e2e` from game/ for 5.3.

Exact owned files: `game/.gitignore`, `game/README.md`, `game/apps/bots/package.json`, `game/apps/bots/src/behaviour.ts`, `game/apps/bots/src/client.ts`, `game/apps/bots/src/config.ts`, `game/apps/bots/src/confusion.ts`, `game/apps/bots/src/index.ts`, `game/apps/bots/src/persona.ts`, `game/apps/bots/src/sim-cli.ts`, `game/apps/bots/src/sim.ts`, `game/apps/bots/src/spawner.ts`, `game/apps/bots/test/client.test.ts`, `game/apps/bots/test/persona.test.ts`, `game/apps/bots/test/sim.test.ts`, `game/apps/bots/tsconfig.json`, `game/apps/ingest/fixtures/pool/ATTRIBUTION.md`, `game/apps/ingest/fixtures/pool/images/c001.jpg`, `game/apps/ingest/fixtures/pool/images/c002.jpg`, `game/apps/ingest/fixtures/pool/images/c003.jpg`, `game/apps/ingest/fixtures/pool/images/c004.jpg`, `game/apps/ingest/fixtures/pool/images/c005.jpg`, `game/apps/ingest/fixtures/pool/images/c006.jpg`, `game/apps/ingest/fixtures/pool/images/c007.jpg`, `game/apps/ingest/fixtures/pool/images/c008.jpg`, `game/apps/ingest/fixtures/pool/images/c009.jpg`, `game/apps/ingest/fixtures/pool/images/c010.jpg`, `game/apps/ingest/fixtures/pool/images/c011.jpg`, `game/apps/ingest/fixtures/pool/images/c012.jpg`, `game/apps/ingest/fixtures/pool/images/c013.jpg`, `game/apps/ingest/fixtures/pool/images/c014.jpg`, `game/apps/ingest/fixtures/pool/images/c015.jpg`, `game/apps/ingest/fixtures/pool/images/c016.jpg`, `game/apps/ingest/fixtures/pool/images/c017.jpg`, `game/apps/ingest/fixtures/pool/images/c018.jpg`, `game/apps/ingest/fixtures/pool/images/c019.jpg`, `game/apps/ingest/fixtures/pool/images/c020.jpg`, `game/apps/ingest/fixtures/pool/images/c021.jpg`, `game/apps/ingest/fixtures/pool/images/c022.jpg`, `game/apps/ingest/fixtures/pool/images/c023.jpg`, `game/apps/ingest/fixtures/pool/images/c024.jpg`, `game/apps/ingest/fixtures/pool/images/c025.jpg`, `game/apps/ingest/fixtures/pool/images/c026.jpg`, `game/apps/ingest/fixtures/pool/images/c027.jpg`, `game/apps/ingest/fixtures/pool/images/c028.jpg`, `game/apps/ingest/fixtures/pool/images/c029.jpg`, `game/apps/ingest/fixtures/pool/images/c030.jpg`, `game/apps/ingest/fixtures/pool/images/c031.jpg`, `game/apps/ingest/fixtures/pool/images/c032.jpg`, `game/apps/ingest/fixtures/pool/images/c033.jpg`, `game/apps/ingest/fixtures/pool/images/c034.jpg`, `game/apps/ingest/fixtures/pool/images/c035.jpg`, `game/apps/ingest/fixtures/pool/images/c036.jpg`, `game/apps/ingest/fixtures/pool/images/c037.jpg`, `game/apps/ingest/fixtures/pool/images/c038.jpg`, `game/apps/ingest/fixtures/pool/images/c039.jpg`, `game/apps/ingest/fixtures/pool/images/c040.jpg`, `game/apps/ingest/fixtures/pool/images/c041.jpg`, `game/apps/ingest/fixtures/pool/images/c042.jpg`, `game/apps/ingest/fixtures/pool/images/c043.jpg`, `game/apps/ingest/fixtures/pool/images/c044.jpg`, `game/apps/ingest/fixtures/pool/images/c045.jpg`, `game/apps/ingest/fixtures/pool/images/c046.jpg`, `game/apps/ingest/fixtures/pool/images/c047.jpg`, `game/apps/ingest/fixtures/pool/images/c048.jpg`, `game/apps/ingest/fixtures/pool/images/c049.jpg`, `game/apps/ingest/fixtures/pool/images/c050.jpg`, `game/apps/ingest/fixtures/pool/images/c051.jpg`, `game/apps/ingest/fixtures/pool/images/c052.jpg`, `game/apps/ingest/fixtures/pool/pool.json`, `game/apps/ingest/package.json`, `game/apps/ingest/src/cli.ts`, `game/apps/ingest/src/countries-lookup.ts`, `game/apps/ingest/src/image.ts`, `game/apps/ingest/src/index.ts`, `game/apps/ingest/src/panoramax.ts`, `game/apps/ingest/src/pool.ts`, `game/apps/ingest/test/image.test.ts`, `game/apps/ingest/test/panoramax.test.ts`, `game/apps/ingest/test/pool.test.ts`, `game/apps/ingest/tsconfig.json`, `game/apps/server/package.json`, `game/apps/server/src/index.ts`, `game/apps/server/src/main.ts`, `game/apps/server/src/match.ts`, `game/apps/server/src/media.ts`, `game/apps/server/src/pool.ts`, `game/apps/server/src/server.ts`, `game/apps/server/test/helpers.ts`, `game/apps/server/test/leak.test.ts`, `game/apps/server/test/match.test.ts`, `game/apps/server/tsconfig.json`, `game/apps/web/index.html`, `game/apps/web/package.json`, `game/apps/web/src/App.vue`, `game/apps/web/src/components/FinalView.vue`, `game/apps/web/src/components/GuessMap.vue`, `game/apps/web/src/components/HomeView.vue`, `game/apps/web/src/components/ResultMap.vue`, `game/apps/web/src/components/ResultView.vue`, `game/apps/web/src/components/RoundView.vue`, `game/apps/web/src/env.d.ts`, `game/apps/web/src/index.ts`, `game/apps/web/src/lib/connection.ts`, `game/apps/web/src/lib/mapStyle.ts`, `game/apps/web/src/main.ts`, `game/apps/web/src/stores/match.ts`, `game/apps/web/src/style.css`, `game/apps/web/test/result.test.ts`, `game/apps/web/test/store.test.ts`, `game/apps/web/tsconfig.json`, `game/apps/web/vite.config.ts`, `game/data/ne_110m_admin_0_countries.geojson`, `game/docs/recon.md`, `game/e2e/classic.spec.ts`, `game/package-lock.json`, `game/package.json`, `game/packages/core/package.json`, `game/packages/core/src/classic.ts`, `game/packages/core/src/countries.ts`, `game/packages/core/src/country.ts`, `game/packages/core/src/geo.ts`, `game/packages/core/src/index.ts`, `game/packages/core/src/registry.ts`, `game/packages/core/src/rng.ts`, `game/packages/core/src/types.ts`, `game/packages/core/test/classic.test.ts`, `game/packages/core/test/country.test.ts`, `game/packages/core/test/pool.ts`, `game/packages/core/test/purity.test.ts`, `game/packages/core/test/rng.test.ts`, `game/packages/core/tsconfig.json`, `game/packages/proto/package.json`, `game/packages/proto/src/index.ts`, `game/packages/proto/src/messages.ts`, `game/packages/proto/test/messages.test.ts`, `game/packages/proto/tsconfig.json`, `game/playwright.config.ts`, `game/scripts/e2e.mjs`, `game/tests/readme.test.ts`, `game/tests/recon.test.ts`, `game/tests/repo-hygiene.test.ts`, `game/tests/workspace.test.ts`, `game/tsconfig.base.json`, `game/vitest.config.ts`.

### Phase 5 QA — 2026-12-11

No mechanical QA findings.

### Phase 3 QA — 2026-12-11

No mechanical QA findings.

## Closed by override

Closed 2026-12-12 by julio: Duplicate of MM-215 from before ticket binding (H-9); Goal 1 code merged into OPENWORLD main.. Not evidence (D-87): the unchecked boxes are waived, not done; promotion still needs every box.

- (no unchecked box)
