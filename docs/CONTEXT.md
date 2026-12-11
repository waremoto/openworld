# CONTEXT.md — OPENWORLD Project State

> Single source of truth for current state, architecture decisions, and active sprint.
> Updated: 2026-12-11

OPENWORLD is a free, fast, WorldGuessr-style browser geography party game, extended with minigames built on live
world data. This repository is a fork of [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) (MIT), used
as a parts library; the game lives in `game/`. Plan: [research/openworld-plan-2026-12-10.md](research/openworld-plan-2026-12-10.md).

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
| OW-D2 | How GEV is used | Fork as a **parts library**; the game lives in `game/`, GEV source outside it stays untouched | Fast matches don't need the whole console; untouched upstream keeps merges possible. GEV code is MIT, but its non-commercial bundled datasets (TeleGeography cables, Bhote Koshi imagery) never ship in the game | 2026-12-10 |
| OW-D3 | Backend | **NetcodeGG (Nakama)** | Operator's pick: one backend for all Ware games (matchmaking, auth, leaderboards, authoritative matches). So the minigame core is pure TypeScript that runs in Nakama's JavaScript runtime; Goal 1 uses a small stand-in server speaking the same messages | 2026-12-10 |
| OW-D4 | Bots | Bots carry an **"AI" tag**, behind a feature flag `bots.aiTag` = `visible` (default), `hidden` or `admin` (admins only) | Operator's pick. The plan's separate bot rating was not adopted | 2026-12-10 |
| OW-D5 | Classic imagery | **Open sources only for now (Mapillary, Panoramax)**; Google Street View waits for recon | Confirmed by the operator 2026-12-10: the anti-cheat design re-hosts images without ids, and Google's terms restrict caching and re-hosting its imagery; Goal 1's recon records the verdict | 2026-12-10 |
| OW-D6 | First build | Goal 1 is built twice, by Paperclip and by Orkest, each on its own branch (Orkest trial Track 3) | The better result is merged; later goals alternate or go to the tool that wins | 2026-12-10 |
| OW-D7 | Bot ground truth | A session that says hello with `role: 'bot'` and the shared bot key is sent a `bot_hint` (the round's truth) to sample its error model from; human sessions never get it, and the leak test covers them. Bots are admitted only with the key, and carry `isBot` through the `bots.aiTag` flag (`aiTag` per viewer) | Bots must be headless clients on the human protocol, yet a bot has to know the answer to simulate a plausible miss; the alternative (a bot that solves the picture) needs the offline vision model of plan §4.5 | 2026-12-11 |
| OW-D8 | Classic scoring and Country Rush | Classic: `round(5000 * exp(-km / 1492.7))` from great-circle distance; Country Rush: 5000 for the right country, 0 otherwise. Bot band targets (mean round score at Elo 1000 / 1500 / 2000: 1800 / 3050 / 4100) were calibrated on the 52-clue fixture pool and must be recalibrated with the real pool | Deterministic and simple; calibrated numbers are config, not law | 2026-12-11 |
| OW-D9 | Goal 1 result kept | **Orkest B (MM-215)** merged; MAR-2, MAR-3, MM-212 and the direct Claude Code run stay unmerged | Only result passing all nine checks from a bare clone, most tests (114), on harness v0.1-473 with a commit per box, and it plays properly by hand (offline map, bot from the UI). MAR-3 passed every check but its guess map is blank, so Goal 2 adds a check that the map shows | 2026-12-11 |

---

## Milestone Status

| Milestone | Status | Notes |
|---|---|---|
| Goal 1: recon, core, single-player Classic, first bots | ✅ Merged 2026-12-11 (Orkest B, MM-215; chosen over four other runs, see OW-D9) | [../GOAL.md](../GOAL.md); plan phases 0 and 1 (single-player part) |
| Goal 2: multiplayer (Duel, party rooms, bot fill) on NetcodeGG | ⏳ Pending | Plan phase 2 |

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

## Active implementation

- [OW-1: OPENWORLD_GOAL1](orkest/openworld_goal1.imp.md) — Shipped OW-1.1, OW-1.2, OW-1.3, OW-1.4, OW-1.5 (unattended run); source 04d43ab76c27ed522300f38039efba9e3f30be4c, executed tests, QA and fresh gate 20261211T164416Z-fresh2-8545b683 recorded.
