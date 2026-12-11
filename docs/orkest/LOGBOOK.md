# LOGBOOK — session history

Append actual work only. Preserve every prior entry. Each entry contains
Accomplished / Decisions / Blockers / Next. Adoption and test results are recorded
only after they occur; this scaffold makes no claim that init or trust succeeded.

## 2026-12-11 — OW-1: OPENWORLD_GOAL1

### Accomplished

- Created a grounded plan-only tracker.

### Decisions

- Allocate identity locally; implementation evidence remains unclaimed.

### Blockers

- See tracker questions and dependencies; implementation is still unverified.

### Next

- Execute the first runnable phase under the Orkest workflow.

## 2026-12-11 — OW-1: unattended run, phases 1, 2, 3, 4, 5

### Accomplished

- OW-1.1: game/ npm workspace with six packages on Node 24, vitest and TypeScript (OW-1.1.1)
- OW-1.1: packages/core: Minigame contract, seeded RNG, Classic Pin Drop and Country Rush, haversine scoring 0-5000, bot policies, match generation (OW-1.1.2, OW-1.1.3)
- OW-1.1: Purity test over packages/core/src using the TypeScript 5 compiler API, with planted-violation cases (OW-1.1.4)
- OW-1.1: game/docs/recon.md with 19 sourced verdicts and a never-ship list, and a coverage test (OW-1.1.5)
- OW-1.2: packages/proto: zod client and server messages, strict public clue schema, bots.aiTag flag with resolveAiTag (OW-1.2.1)
- OW-1.2: apps/ingest: Panoramax STAC fetcher, offline Natural Earth country lookup, sharp re-encode that removes all metadata, pool builder (OW-1.2.2)
- OW-1.2: Fixture pool of 52 clues from 19 countries with licences, attribution and a metadata-free image each, fetched live (OW-1.2.3)
- OW-1.3: apps/server: authoritative WebSocket match state machine for 5-round Classic and Country Rush, validated by the strict proto schema on every outgoing message (OW-1.3.1)
- OW-1.3: Media route serving round images under opaque keys, re-encoded through sharp so no metadata can leave the server even from a dirty file (OW-1.3.1, OW-1.3.2)
- OW-1.3: Leak test over all 52 fixture clues and both minigames: public clues, every pre-reveal WebSocket frame and the served image bytes (OW-1.3.2)
- OW-1.4: apps/bots personas (Elo, home region, style, tilt), seeded country confusion matrix, log-normal distance error and thinking time (OW-1.4.1)
- OW-1.4: Headless BotClient over the same WebSocket protocol, createBotSpawner hook, server dev entry with bot fill, and the bots.aiTag flag (visible default, hidden, admin) tested end to end (OW-1.4.2)
- OW-1.4: Simulation runner: npm run sim -w apps/bots -- --matches 2000 finishes in about 8 s and prints mean score per Elo band; Elo 1500 lands +1.0% from its target, higher Elo scores higher (OW-1.4.3)
- OW-1.5: apps/web: Vue 3 + Vite + Pinia single-player Classic with a MapLibre minimap on offline Natural Earth outlines, GUESS, a result view with the guess-to-answer line and points, 5 rounds and a total, in GEV's dark console colours and type (OW-1.5.1)
- OW-1.5: AI tag in the result and final views, driven by the per-viewer aiTag the server resolves from bots.aiTag; SSR-rendered unit test (OW-1.5.2)
- OW-1.5: Playwright headless e2e: a full 5-round Classic match to a final total equal to the sum of round points, and a bot opponent's result row carrying AI; scripts/e2e.mjs installs Chromium and borrows Debian libraries and a font when the box has none (OW-1.5.3)
- OW-1.5: game/README.md (43 lines) with a test that its npm scripts exist, and a hygiene test: nothing changed outside game/ and docs/, GOAL.md untouched, no non-commercial GEV dataset copied (OW-1.5.4)
- OW-1.5: CONTEXT records the game state and decisions OW-D7 and OW-D8
- Fresh-clone gate 20261211T164416Z-fresh2-8545b683 passed on 04d43ab76c27.

### Decisions

- TypeScript pinned to 5.x because TypeScript 7 ships no compiler API the purity test needs
- Country Rush scores 5000 for the right country and 0 otherwise
- Bot policies live in core and take an abstract BotSkill; the persona-to-skill mapping goes in apps/bots
- Media keys are opaque hashes of seed, minigame and clue id, mapped to image files only by the server
- Panoramax pictures come from federated instances: pool builder skips a picture whose image 404s instead of aborting the run
- Pool difficulty is a deterministic placeholder spread until the offline vision-LLM labelling exists
- Server-side provenance (source URL) sits in pool.json only, never in a core Clue or a protocol message
- The bot_hint message is sent only to hello role bot with the bot key (OW-D7, to be recorded in CONTEXT)
- The server calls ServerMessageSchema.parse on every outgoing message, so an extra field on a public clue cannot be sent
- Bots are admitted by hello role bot plus a shared key and are the only seats that get bot_hint
- Bot opponents are requested with start_match bots=N and connected by an injected spawnBots hook, keeping the server independent of apps/bots
- A reveal waits for ready from every connected human, with a 20 s fallback timer
- Bot ground truth reaches only authenticated bot sessions as bot_hint; humans never receive it (tested)
- Band targets in config were calibrated against the 52-clue fixture pool, with two seeds agreeing within 1%
- The sim imports the server by relative path and the server package depends on bots, so there is no package cycle
- Bots only time out when timeScale is above 0, because a silent bot would stall a zero-delay simulation
- npm test runs unit tests only (CLAUDE.md: Playwright is separate); npm run test:e2e runs the browser tests
- MapLibre is excluded from Vite dependency pre-bundling because its worker fails to load from .vite/deps
- A flaky leak-test false positive (random UUIDs containing a clue id like c039) was fixed by scrubbing UUIDs and media keys before the id check

### Blockers

- None: no gate failed in this phase; the TypeScript 7 compiler-API gap was resolved by pinning 5.x (OW-1.1.4).
- None: live Panoramax flakiness (404 and 503 on some instances) cost two extra ingest runs but did not block the box.
- None.
- None open. The sandbox had no Chromium system libraries and no root, solved inside .cache by scripts/e2e.mjs.

### Next

- Phase 2: proto messages, Panoramax ingest, fixture pool
- Phase 3: authoritative WebSocket server and the leak test
- Phase 4: bot personas, headless client, aiTag flag wiring, simulation
- Phase 5: web app, Playwright end-to-end, README
- Fresh-clone gate over all phases, commit-run, final audit; promotion is withheld in the unattended lane
