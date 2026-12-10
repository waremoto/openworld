# OPENWORLD product plan (operator, 2026-12-10)

The operator's revised plan, recorded as given. Locked decisions live in [../CONTEXT.md](../CONTEXT.md); where they
differ from this text, CONTEXT wins.

## Revised plan: a free, faster WorldGuessr-style game, extended with minigames built on GEV's live data

What changed from the first plan:
- **The answer is kept off the client.** Live clues are copied into a clue pool before a match starts. The first plan fetched live data during the round, which was slow and leaked the answer.
- **Every game mode is a plug-in "minigame".** That's what makes a WarioWare-style bundle possible later.
- **Bots are part of the first milestone.** They use the same connection protocol as human players, so they also serve as the load-test and balance-test tools.
- **GEV is used as a parts library.** The first plan forked the whole console, which is too heavy for fast matches.

## 1. Product

**Tagline:** *"Spy-satellite HUD meets party game."* GEV's dark intelligence-console look gives us an identity that GeoGuessr and WorldGuessr don't have. Fast minigames give it energy.

**The minimum to match WorldGuessr in the MVP:**
- Free, unlimited rounds, and you can play as a guest with no signup.
- Classic mode: look at street-level imagery, drop a pin, get up to 5000 points.
- Country mode: answer by picking a country.
- Ranked duels with HP and Elo ratings.
- Private party rooms with a share code.
- A daily challenge and leaderboards.

**Where we beat it:**
- **Shorter matches:** 3 minutes or less.
- **Live-world rounds** that you can't solve with a reverse image search.
- **A Gauntlet mode**: a WarioWare-style string of microgames.
- **A cosmetic look**: FLIR, night-vision and CRT filters, earned through play.
- **A populated lobby from day one**, filled by bots.

## 2. The minigame contract (the core of the architecture)

Every mode implements the same interface, so the bundle is just a playlist of modules:

```ts
interface Minigame {
  id: string; durationMs: number; inputKind: 'pin' | 'choice' | 'country' | 'tap' | 'higherLower';
  generate(seed, difficulty, cluePool): Round        // the answer stays on the server
  clientView(round): PublicClue                       // only what the player sees
  score(round, guess, elapsedMs): number              // 0–5000, deterministic
  bot: BotPolicy                                      // how a bot plays it (see §4)
}
```

Rounds are seeded, so any match can be replayed exactly. That makes debugging, anti-cheat review and bot simulation possible.

## 3. Minigame catalog

| # | Minigame | GEV source | Length | Input | Fit |
|---|---|---|---|---|---|
| 1 | **Classic Pin Drop** | Street-level imagery (Mapillary, Panoramax) | 20–60 s | pin | MVP |
| 2 | **Country Rush** | same imagery | 10–15 s | country | MVP |
| 3 | **Radio Roulette**: a live radio station plays; guess the country | Radio Browser | 10 s | country | MVP, cheap and fun |
| 4 | **Flight Spotter**: a plane icon, its heading and altitude over a blank globe; where is it? | OpenSky, adsb.lol | 15 s | pin | MVP live |
| 5 | **Sat Snipe**: "ISS overhead in 10 s." Tap the ground track | CelesTrak, satellite.js | 8 s | tap | Gauntlet |
| 6 | **Zoom Out**: start at a max-zoom satellite tile that zooms out over time; guessing early pays more | Sentinel-2, Esri | 20 s | pin | Gauntlet |
| 7 | **Higher/Lower Planet**: "Right now, more planes over Japan or Brazil?" | live counts | 5 s | higherLower | Gauntlet |
| 8 | **Ship in the Fog**: an AIS ship track in FLIR view; which strait or port? | AISStream | 15 s | choice | Gauntlet |
| 9 | **Fire Watch**: a cluster of fire hotspots seen from orbit; which country? | NASA FIRMS | 10 s | country | Gauntlet |
| 10 | **Storm Chaser**: an animated weather front; which city gets hit? | GFS, radar | 15 s | choice | later |
| 11 | **Launch Pad**: the next launch's rocket; pick its pad | Launch Library 2 | 10 s | pin | later |
| 12 | **Night-Vision Classic**: Classic mode under the NVG or CRT filter | GEV optical shaders | 30 s | pin | hard mode |

**Left out on purpose:** CCTV and ALPR (licence-plate camera) layers, and anything that shows identifiable people. Those are privacy and abuse risks, and they would be bad press for a party game.

**Mode structure:**
- **Classic:** 5 rounds.
- **Duel:** two players with 6000 HP each. Each round, the lower scorer takes damage equal to the score gap times a multiplier that grows every round.
- **Gauntlet:** 8–15 microgames of 5–10 s each, 3 lives, speeding up as you go, with a boss round at the end. In Party mode, 2–8 players play the same Gauntlet seed.
- A Mario Party-style board is a later layer on top of the same modules.

## 4. Realistic bots (part of the first milestone)

Bots connect over **the same WebSocket protocol as humans**. One headless bot client serves three jobs:
- **Population:** filling lobbies.
- **Load tests:** thousands of bots against staging.
- **Balance tests:** 10k simulated matches per new minigame, to tune scoring.

**How a bot decides its guess** (the error model):
1. **Persona.** Each bot has a target Elo, a home region (it is better near home), a "style" (fast and reckless vs. slow and careful), and tilt (it plays worse after losing two rounds in a row).
2. **Right country or not.** The chance of picking the right country depends on the bot's skill and the clue's difficulty. A wrong country is drawn from a **confusion matrix** (Portugal↔Spain, Russia↔Ukraine), not at random. We seed that matrix from intuition and replace it with real human guess logs once we have them.
3. **Distance error.** Within a country, the error follows a heavy-tailed (log-normal) distribution, so bots sometimes nail it and sometimes miss badly.
4. **Behaviour.** Thinking time follows a log-normal curve. Bots visibly pan the camera, hover their pin, move it, then lock in. Some time out. They send emotes, and their names, avatars and flags look like real players'.
5. **Clue difficulty.** Offline, a vision LLM guesses every Classic clue. Its error becomes that clue's difficulty label, which drives both the bot model and matchmaking. This costs one LLM call per clue at import time, and nothing at play time.

**Honesty rule:** bots carry an "AI" tag (see CONTEXT for the decided form).

## 5. Architecture

```
apps/web        Vue 3 + Vite + Pinia (same stack as GEV, so its modules port easily)
                ├─ MapLibre 2D guess map (fast, mobile-friendly) for pin input
                ├─ Cesium globe, only for minigames that need it (lazy-loaded)
                └─ gev-kit/ — a subset copied from GEV at a pinned commit:
                     layer adapters, satellite.js propagation, optical shaders, models
apps/server     Node 24, TypeScript; authoritative match state machine over WebSocket
                ├─ matchmaking (Redis), Elo, rooms, daily challenge
                ├─ minigame registry (the §2 contract)
                └─ media proxy: images are served re-hosted, with no IDs or metadata
apps/ingest     scheduled feed pollers → clue pool (Postgres + object storage),
                each clue with a TTL, a difficulty label and a licence/attribution record
apps/bots       headless bot clients; persona configs; sim and load-test runners
packages/proto  shared message schemas (zod)
```

- **Clue pool, not live fetches.** Every live clue is a frozen copy (positions, an audio-stream URL, a rendered image), so all players and bots in a match see the identical clue. It also means a slow upstream feed never stalls a round.
- **Anti-cheat.** The client never receives the coordinates, image IDs or source URLs. Image IDs from Mapillary or Google can be looked up to get the location, and leaked IDs are reportedly a common cheat in WorldGuessr-style games. The server checks timing, and guesses arrive as a commit followed by a reveal.
- **Backend choice.** NetcodeGG (the Nakama-based backend) — decided, see CONTEXT.

## 6. Phases

| Phase | Deliverable | Exit check |
|---|---|---|
| **0. Recon (≤1 wk)** | Read GEV's `DATA_SOURCES.md` and check each source's terms for game use. Decide whether Classic imagery comes from Mapillary and Panoramax alone or also from Google's Maps Embed API, after reading its terms. Study WorldGuessr's loop and check its licence. | A go/no-go recorded per source; repo scaffolded |
| **1. Classic + bots (2 wk)** | Single-player Classic and Country Rush, an ingest pipeline for 5k street-imagery clues, server-side scoring, and the first bot personas. | Bot simulation: Elo-1500 bots average within ±10% of the target score band; a leak test passes |
| **2. Multiplayer (2 wk)** | Duel with HP, party rooms, matchmaking with bot fill, Elo, guest accounts, daily challenge. | 500 concurrent bots sustained on staging; p95 round-sync under 150 ms |
| **3. Live minigames (2 wk)** | Radio Roulette and Flight Spotter, using the clue-pool TTL. | Snapshot freshness under 5 min; the bot model is tuned for these modes |
| **4. Gauntlet (2–3 wk)** | Sat Snipe, Zoom Out, Higher/Lower and Fire Watch; the microgame intro cards; lives; speed-up. | Playtesters finish a Gauntlet in under 3 min and want to replay it (subjective test) |
| **5. Launch** | Cosmetic filters, share links, mobile pass, attribution page. | Public beta |

## 7. Visual design

The operator drives UI mockups separately (a ChatGPT image session: a style tile first, then the home, lobby, Classic
in-round, round result, Duel, Gauntlet intro and in-play, podium, and mobile screens) under the identity "spy-satellite
HUD meets party game": a near-black navy console base (#05080F), cyan/teal HUD lines, monospace telemetry; a party layer
in hot orange #FF5A1F, electric yellow #FFD60A, magenta #FF2E88 and lime #7CFF4F; AA contrast; no copying of the
GeoGuessr or WorldGuessr look, no real logos, faces or licence plates. The style tile and screens 3, 6 and 7 come back
to become design tokens and components.
