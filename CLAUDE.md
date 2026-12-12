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

Read [docs/CONTEXT.md](docs/CONTEXT.md) first for current state, locked decisions
and active work, then [docs/DOCS-PROTOCOL.md](docs/DOCS-PROTOCOL.md). Project rules
and settled operator decisions take precedence over methodology defaults.

## Stack

- Language: TypeScript (Node 24)
- Framework/runtime: Vue 3 + Vite + Pinia, MapLibre; NetcodeGG (Nakama) backend, stand-in WebSocket server for now
- Build: `npm run build` in `game/`
- Tests: `npm test` in `game/` (unit), Playwright for end-to-end

## Orkest workflow

The only suite entry is `/orkest [description]` (short alias `/ork`): match or create a grounded live
tracker, plan, TDD, commit each evidenced box, QA, append logbook and continue
through committed promotion. `/orkest doctor` is its read-only hygiene subcommand;
explicit `--fix` applies only its proven safe set. There is no separate doctor
skill or legacy skill aliases; `/ork` is the same skill under its short name. Read the canonical skill's PROTOCOL/WORKFLOW and
OPERATIONS resources; locate authoring/projection roots in harness-registry.json.

Live trackers are `docs/orkest/<topic>.imp.md` (lowercase DESCRIPTION_NAME);
ID/frontmatter/H1 agree as `KEY-N: DESCRIPTION_NAME` (key from docs/orkest/.key;
`ORK-N` without a key). Existing six-digit ORK IDs retain their stored spelling. Existing `-ORK.md`
and legacy `-IMPL.md` trackers stay readable. Done/planned/parked stay separate.
Product state remains in docs/CONTEXT.md and docs/TODO.md; durable history is the
append-only docs/orkest/LOGBOOK.md. Handoffs are ephemeral and never staged.

Two or more source-content files require a committed Plan before edits. Use only
feat/polish/fix/refactor/docs/test commit types, exact owned paths and actual
session trailers. A checked box, clean Git, vendor doctor or external board is
not verification. Execute required tests/builds and preserve unrelated local work.
The person's default run is the promotion decision; no second confirmation.
Unattended runs never promote, migrate, edit peer trackers or leave their worktree.

## Installed release and startup

Normal Update and bin/orkest-init share the same local, journaled reconciler as
startup. It installs/verifies new skill bytes before retiring proven-owned old
copies, keeps backups outside discovery roots and preserves local edits/disables.
Migration waits for clean-tree/deployed consumer/native readiness, uses git moves
and link rewrites, and makes its own refactor commit. Startup never fetches,
sweeps other repos, runs a feature or promotes. Old layouts remain readable while
pending. An unready development release refuses live update rather than claiming
success. Runs and Update need the integration branch or one declared in
`.orkest/branches.json` (`integration`, `also` globs); any other branch is refused. Init is dry by default and requires this Git repository and a base commit.

Claude/Codex retain TDD/session fingerprint policies plus startup/statusline;
Codex's adapter normalizes every file in apply_patch. Grok uses its own trusted
project SessionStart configuration and inline policy checks. Honor native first
trust; never change global trust or approvals. Claude-only reload fields stay
conditional. Codex/Grok may require native refresh/next session for cached skills.

Use ORKEST_* settings; GHOSTDEV_* and .ghostdev/hooks.json remain one-release read
fallbacks. New disables go in .orkest/hooks.json; explicit empty event arrays and
local handlers remain owned by the project. Available Codex metrics drive the
installed usage reserve; unknown metrics are never guessed. See the skill workflow.
