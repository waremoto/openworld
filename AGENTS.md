# OPENWORLD

A free, fast, WorldGuessr-style browser geography party game with minigames built on live world data. A fork of God's
Eye View (GEV, MIT) used as a dependency: **the game lives in `game/`, imports GEV only through
`game/packages/gev-kit`, and never edits GEV's source outside `game/`.** Every GEV feature has a minigame, a job or a
stated reason to be left out ([plan v2](docs/research/openworld-plan-v2-2026-12-12.md) §7).

Hard rules:
- Answers never reach the client before the reveal: no coordinates, image ids, source URLs or metadata in a public clue.
- `game/packages/core` stays pure TypeScript (no Node, DOM or network APIs): it must run in Nakama's JS runtime.
- No non-commercial GEV dataset ships in `game/`; every clue keeps its licence and attribution.
- Public cameras only under the rules of plan v2 §8: open-licensed road and landscape stills, never committed to the
  repository. No ALPR, licence-plate or identifiable-people content.
- Upstream GEV is merged whole, never cherry-picked, squashed or rebased: run `npm run upstream` in `game/`, then follow
  [docs/reference/upstream-sync.md](docs/reference/upstream-sync.md).

## Stack

- Language: TypeScript (Node 24)
- Framework/runtime: Vue 3 + Vite + Pinia, MapLibre; NetcodeGG (Nakama) backend, stand-in WebSocket server for now
- Build: `npm run build` in `game/`
- Tests: `npm test` in `game/` (unit), Playwright for end-to-end

## Orkest harness

This file is the one source of agent rules: Claude Code reads it through `CLAUDE.md` (`@AGENTS.md`), Codex, Grok
and other agents read it directly. Rules only; a fact that changes belongs in `docs/PROJECT.md`.

The project keeps four kinds of doc. This file. `docs/PROJECT.md`, the project doc: an "At a glance" block that
`orkest.py roadmap` generates from the trackers, then What this is, Direction and the Decisions in force (superseded
ones move to `docs/archive/decisions.md`). Trackers in `docs/orkest/<topic>.imp.md`, built from the ticket the run
started from. Optional notes in `docs/reference/` and `docs/research/`. The board holds the queue, git and each
tracker's notes hold the history: there is no TODO, BACKLOG, LOGBOOK or handoff file to keep.

The only suite entry is `/orkest [description]` (short alias `/ork`): match or create a grounded live tracker, plan,
TDD, commit each evidenced box, QA and continue through committed promotion. `/orkest doctor` is its read-only
hygiene subcommand; explicit `--fix` applies only its proven safe set. Read the canonical skill's PROTOCOL, WORKFLOW
and OPERATIONS; locate authoring and projection roots in harness-registry.json.

Tracker ids, front matter and H1 agree as `KEY-N: DESCRIPTION_NAME` (key from docs/orkest/.key; `ORK-N` without a
key). Existing `-ORK.md` and legacy `-IMPL.md` trackers stay readable. Done, planned and parked stay separate.

Two or more source-content files require a committed Plan before edits. Use only feat/polish/fix/refactor/docs/test
commit types, exact owned paths and actual session trailers. A checked box, clean Git, vendor doctor or external
board is not verification. Execute required tests and builds and preserve unrelated local work. The person's default
run is the promotion decision; no second confirmation. Unattended runs never promote, migrate, edit peer trackers or
leave their worktree.

Update and bin/orkest-init share the journaled reconciler that startup runs. It installs and verifies new skill bytes
before retiring proven-owned old copies, keeps backups outside discovery roots and preserves local edits and
disables. Startup never fetches, sweeps other repos, runs a feature or promotes. Runs and Update need the integration
branch or one declared in `.orkest/branches.json`. Honor native first trust; never change global trust or approvals.
Use ORKEST_* settings; new hook disables go in .orkest/hooks.json.
