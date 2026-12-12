# CONTEXT.md — OPENWORLD Project State

> Single source of truth for current state, architecture decisions, and active sprint.
> Updated: 2026-12-11

OPENWORLD is a free, fast, WorldGuessr-style browser geography party game, extended with minigames built on live
world data. This repository is a fork of [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) (MIT), used
as a parts library; the game lives in `game/`. Plan: [research/openworld-plan-v2-2026-12-12.md](research/openworld-plan-v2-2026-12-12.md)
(accepted 2026-12-12; [v1](research/openworld-plan-2026-12-10.md) for the original design).

---

## What's Running

| Component | State | Notes |
|---|---|---|
| GEV upstream source | Forked, untouched | `waremoto/openworld`, upstream `bilawalsidhu/gods-eye-view` |
| `game/` | Built (Goal 1, merged to `main` 2026-12-11 from `run/mm-215-20d2dd18`) | npm workspaces: `packages/core` (pure TS minigames), `packages/proto` (zod), `apps/ingest` (Panoramax, 52-clue fixture pool from 19 countries), `apps/server` (stand-in for NetcodeGG), `apps/web` (Vue 3 + MapLibre), `apps/bots`. [game/README.md](../game/README.md) says how to run it; verdicts in [game/docs/recon.md](../game/docs/recon.md) |

---

## Architecture Decisions (Locked)

| ID | Decision | Choice | Rationale | Date |
|---|---|---|---|---|
| OW-D1 | Name | **OPENWORLD** | Operator's pick | 2026-12-10 |
| OW-D2 | How GEV is used | A **dependency**, imported only through `game/packages/gev-kit`; GEV's source outside `game/` stays untouched | Replaces "parts library" (2026-12-10): the game is built on GEV's globe and layers, and untouched upstream keeps merges possible. Its non-commercial datasets never ship in the game | 2026-12-12 |
| OW-D3 | Backend | **NetcodeGG (Nakama)** | Operator's pick: one backend for all Ware games (matchmaking, auth, leaderboards, authoritative matches). So the minigame core is pure TypeScript that runs in Nakama's JavaScript runtime; Goal 1 uses a small stand-in server speaking the same messages | 2026-12-10 |
| OW-D4 | Bots | Bots carry an **"AI" tag**, behind a feature flag `bots.aiTag` = `visible` (default), `hidden` or `admin` (admins only) | Operator's pick. The plan's separate bot rating was not adopted | 2026-12-10 |
| OW-D5 | Classic imagery | **Open sources only for now (Mapillary, Panoramax)**; Google Street View waits for recon | Confirmed by the operator 2026-12-10: the anti-cheat design re-hosts images without ids, and Google's terms restrict caching and re-hosting its imagery; Goal 1's recon records the verdict | 2026-12-10 |
| OW-D6 | First build | Goal 1 is built twice, by Paperclip and by Orkest, each on its own branch (Orkest trial Track 3) | The better result is merged; later goals alternate or go to the tool that wins | 2026-12-10 |
| OW-D7 | Bot ground truth | A session that says hello with `role: 'bot'` and the shared bot key is sent a `bot_hint` (the round's truth) to sample its error model from; human sessions never get it, and the leak test covers them. Bots are admitted only with the key, and carry `isBot` through the `bots.aiTag` flag (`aiTag` per viewer) | Bots must be headless clients on the human protocol, yet a bot has to know the answer to simulate a plausible miss; the alternative (a bot that solves the picture) needs the offline vision model of plan §4.5 | 2026-12-11 |
| OW-D8 | Classic scoring and Country Rush | Classic: `round(5000 * exp(-km / 1492.7))` from great-circle distance; Country Rush: 5000 for the right country, 0 otherwise. Bot band targets (mean round score at Elo 1000 / 1500 / 2000: 1800 / 3050 / 4100) were calibrated on the 52-clue fixture pool and must be recalibrated with the real pool | Deterministic and simple; calibrated numbers are config, not law | 2026-12-11 |
| OW-D9 | Goal 1 result kept | **Orkest B (MM-215)** merged; MAR-2, MAR-3, MM-212 and the direct Claude Code run stay unmerged | Only result passing all nine checks from a bare clone, most tests (114), on harness v0.1-473 with a commit per box, and it plays properly by hand (offline map, bot from the UI). MAR-3 passed every check but its guess map is blank, so Goal 2 adds a check that the map shows | 2026-12-11 |
| OW-D10 | All of GEV in the game | Every GEV feature gets a minigame, a job in the game, or a written reason to be left out (plan v2 §7). Cameras are one feature among many | Operator: the game should leverage all of GEV | 2026-12-12 |
| OW-D11 | Public cameras | Allowed under plan v2 §8 (open licence, road and landscape stills, cleaned, short-lived, never committed); ALPR and identifiable people stay banned. Replaces "no CCTV" | Operator accepted plan v2 | 2026-12-12 |
| OW-D12 | Map | Cesium globe, with MapLibre's globe as the light mode | Operator accepted plan v2 | 2026-12-12 |
| OW-D13 | Goal order | 2a planet, 2b solo Gauntlet, 2c Live Cam, then 3 multiplayer with the bot roster | The quick-fire run tests the main bet early and without camera risk | 2026-12-12 |
| OW-D14 | Bots in public | Adds to OW-D4: only `visible` AI tag in public; bots are never counted as people online nor ranked on leaderboards | Honesty with players | 2026-12-12 |

---

## Milestone Status

| Milestone | Status | Notes |
|---|---|---|
| Goal 1: recon, core, single-player Classic, first bots | ✅ Merged 2026-12-11 (Orkest B, MM-215; chosen over four other runs, see OW-D9) | [../GOAL.md](../GOAL.md); plan phases 0 and 1 (single-player part) |
| Goal 2a: the planet (globe, descent, Orbit Drop, wider contract) | ⏳ Next | [ticket](research/goal-2-planet-2026-12-12.md) |
| Goals 2b, 2c: solo Gauntlet, Live Cam | ⏳ Pending | [draft tickets](research/goal-2-next-tickets-2026-12-12.md) |
| Goal 3: multiplayer and bot roster | ⏳ Pending | [plan v2](research/openworld-plan-v2-2026-12-12.md) §9 |

---

## Documentation Index

| Doc | Purpose |
|---|---|
| [README.md](README.md) | Docs folder index |
| [CONTEXT.md](CONTEXT.md) | This file — living state |
| [TODO.md](TODO.md) | Active sprint checklist |
| [BACKLOG.md](BACKLOG.md) | Non-blocking ideas and deferred work |
| [LOGBOOK.md](LOGBOOK.md) | Append-only session history |
| [DOCS-PROTOCOL.md](DOCS-PROTOCOL.md) | Documentation rules |
| [reference/upstream-sync.md](reference/upstream-sync.md) | Working as a fork of God's Eye View: checking and merging upstream |

## Active implementation

- [OW-1: OPENWORLD_GOAL1](orkest/openworld_goal1.imp.md) — Shipped OW-1.1, OW-1.2, OW-1.3, OW-1.4, OW-1.5 (unattended run); source 04d43ab76c27ed522300f38039efba9e3f30be4c, executed tests, QA and fresh gate 20261211T164416Z-fresh2-8545b683 recorded.
