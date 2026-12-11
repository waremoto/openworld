# CONTEXT.md — OPENWORLD Project State

> Single source of truth for current state, architecture decisions, and active sprint.
> Updated: 2026-12-10

OPENWORLD is a free, fast, WorldGuessr-style browser geography party game, extended with minigames built on live
world data. This repository is a fork of [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) (MIT), used
as a parts library; the game lives in `game/`. Plan: [research/openworld-plan-2026-12-10.md](research/openworld-plan-2026-12-10.md).

---

## What's Running

| Component | State | Notes |
|---|---|---|
| GEV upstream source | Forked, untouched | `waremoto/openworld`, upstream `bilawalsidhu/gods-eye-view` |
| `game/` | Planned | Goal 1 ([../GOAL.md](../GOAL.md)) builds it |

---

## Architecture Decisions (Locked)

| ID | Decision | Choice | Rationale | Date |
|---|---|---|---|---|
| OW-D1 | Name | **OPENWORLD** | Operator's pick | 2026-12-10 |
| OW-D2 | How GEV is used | Fork as a **parts library**; the game lives in `game/`, GEV source outside it stays untouched | Fast matches don't need the whole console; untouched upstream keeps merges possible. GEV code is MIT, but its non-commercial bundled datasets (TeleGeography cables, Bhote Koshi imagery) never ship in the game | 2026-12-10 |
| OW-D3 | Backend | **NetcodeGG (Nakama)** | Operator's pick: one backend for all Ware games (matchmaking, auth, leaderboards, authoritative matches). So the minigame core is pure TypeScript that runs in Nakama's JavaScript runtime; Goal 1 uses a small stand-in server speaking the same messages | 2026-12-10 |
| OW-D4 | Bots | Bots carry an **"AI" tag**, behind a feature flag `bots.aiTag` = `visible` (default), `hidden` or `admin` (admins only) | Operator's pick. The plan's separate bot rating was not adopted | 2026-12-10 |
| OW-D5 | Classic imagery | **Open sources only for now (Mapillary, Panoramax)**; Google Street View waits for recon | Recommended, operator to confirm: the anti-cheat design re-hosts images without ids, and Google's terms restrict caching and re-hosting its imagery; Goal 1's recon records the verdict | 2026-12-10 |
| OW-D6 | First build | Goal 1 is built twice, by Paperclip and by Orkest, each on its own branch (Orkest trial Track 3) | The better result is merged; later goals alternate or go to the tool that wins | 2026-12-10 |

---

## Milestone Status

| Milestone | Status | Notes |
|---|---|---|
| Goal 1: recon, core, single-player Classic, first bots | ⏳ Pending | [../GOAL.md](../GOAL.md); plan phases 0 and 1 (single-player part) |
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

- [OW-1: OPENWORLD_GOAL1](orkest/openworld_goal1.imp.md) — plan-only.
