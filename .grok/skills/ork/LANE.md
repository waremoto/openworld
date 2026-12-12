# Orkest unattended lane card

Read this card, the project's own instructions and your tracker. That is all an unattended run needs; the long
[WORKFLOW.md](WORKFLOW.md) and [PROTOCOL.md](PROTOCOL.md) are for people and long interactive sessions.

`H` below is `python -X utf8 bin/orkest.py --repo <root>`; say `python3` where `python` is missing (Linux containers). Every call takes `--lane unattended`; name your branch
with `--own-branch <branch>` unless the runner set `ORKEST_RUN_BRANCH`. Run each `next_command` the helper hands
back; do not invent steps.

## 1. Start

- `H start <tracker id> --lane unattended` on an existing tracker, or, with no tracker yet,
  `H start <description> --lane unattended --goal GOAL.md` then `H bootstrap --lane unattended --goal GOAL.md
  --name <NAME> --input-file <draft.md>`. The goal is a file a person committed; you never write it.
- `ORKEST_TICKET`, when the runner sets it, is written into the tracker as `ticket:`. A tracker bound to another
  ticket refuses the start: stop and report.
- The tracker's `tier:` decides the ceremony. **lean**: one `H plan --phase all --input-file <plan.md> --paths
  <N:file ...>` for the whole goal. **full**: `H plan --phase N` per phase.

## 2. Box (repeat)

1. Write the failing test, then `H verify --phase N --box <id> --expect red --command-json '[...]'`.
2. Implement, then the same `verify` without `--expect red`.
3. `H checkpoint --phase N --box <id> --paths <exact files>`: one commit per box, its evidence on the box line.
4. `H next`. It names the next box, phase step or gate.

A phase with `> visible: screen|screenshot|transcript <target>` needs that check made in the phase: an e2e test
whose receipt names the target, or the screenshot or transcript file committed with a box. QA refuses a phase of a
`surface: ui|cli` tracker without one.

If `next` answers `parallel`, its phases own disjoint files: give each to its own subagent with the command it lists
(`H next --phase N --lane unattended`, then the box steps above for that phase only, until it answers
`parallel-done`). Wait for all of them; the `join`
phase runs after.

**Staffing.** `plan` and `next` answer `staffing`: a phase `by: builder` goes to a subagent with the named `model`
(`tier-high`, `tier-med`, `tier-low`); at `qa-pass` and the final audit a fresh one on high gets the diff and the "Done
when" list, never your conclusion. Without a tool to start subagents, add `--subagents off` to `start`, do it all
yourself and say so in your closing note. If the tool refuses a call or a model name, do that part yourself, say so and go
on.

## 3. Gate

- At the phase boundary `next` asks for `verify --phase N` (no box), `qa-pass`, `logbook --input-file <json>` and
  `commit-phase`. A lean tracker does this once, at its last phase.
- Before the run is done, `next` asks for `H gate run --fresh --phase all --name fresh -- <test command>`: a fresh
  clone of HEAD runs the tests. Wait for its verdict with `H gate wait <id>`; then `H commit-run`.
- Never start a long command outside `gate run`; never judge a run by a log tail.

## 4. Close

- `H close --lane unattended --as agent` when you are sure: every box evidenced and the fresh gate passed. It commits
  `closed: agent` to the tracker.
- When it answers `ask`, you are not sure: post its reason and its list of commits (sha and subject) as your request
  for a manual check, and stop. Do not close, do not promote, do not merge or push.
- Rule 24 always: stay on your own branch, never promote, never touch another tracker, a person's box or the goal file.
