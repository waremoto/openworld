# OPENWORLD (`game/`)

A free, fast, WorldGuessr-style geography game. This folder is the game; GEV's own source outside it is untouched.
Needs Node 24. Plan: [../docs/research/openworld-plan-2026-12-10.md](../docs/research/openworld-plan-2026-12-10.md);
source verdicts: [docs/recon.md](docs/recon.md).

```
npm ci          # install all workspaces
npm test        # unit tests: core, proto, ingest, server (leak test), bots, web
npm run test:e2e  # Playwright, headless: a full 5-round match and the AI tag (installs Chromium on first run)
```

## Run it

**Server** (stand-in for NetcodeGG, WebSocket plus the image route), on port 8787:

```
npm run dev -w apps/server          # PORT=8787  AI_TAG=visible|hidden|admin  BOT_SPEED=1
```

**Web app** (Vue 3 + Vite + Pinia + MapLibre), proxied to the server, at http://127.0.0.1:5173:

```
npm run dev -w apps/web
```

Press **Play Classic** for single player: look at the picture, click the minimap, press GUESS, five rounds.

**Bots** are headless clients on the same WebSocket protocol. Press **Play vs bot** and the server connects one that
joins your match; its result row carries the "AI" tag. `AI_TAG` is the `bots.aiTag` flag: `visible` (default) shows the
tag to everyone, `hidden` to nobody, `admin` only to a client whose hello carries `ADMIN_KEY`.

**Simulation** plays many bot matches over the protocol and prints the mean score per Elo band (a few seconds for 2000):

```
npm run sim -w apps/bots -- --matches 2000
```

## Layout

`packages/core` pure TypeScript minigames (Classic, Country Rush), seeded rounds, scoring, bot policies ·
`packages/proto` zod messages · `apps/ingest` Panoramax fetcher and the fixture pool
(`npm run ingest -w apps/ingest -- --out <dir>`) · `apps/server` · `apps/web` · `apps/bots`.
