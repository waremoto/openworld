# docs/ — {project-name} documentation

Start with [PROJECT](PROJECT.md): what this is, direction and the decisions in force.

| Document | Purpose |
|---|---|
| [TODO](TODO.md) | Current sprint |
| [BACKLOG](BACKLOG.md) | Deferred work |
| [Design references](reference/design/README.md) | Operator mockups: style tile and Gauntlet screens |
| [Upstream sync](reference/upstream-sync.md) | How we work as a fork of God's Eye View: `npm run upstream`, what to read, how to merge |
| [Protocol](DOCS-PROTOCOL.md) | Canonical methodology pointer and local rules |
| [LOGBOOK](orkest/LOGBOOK.md) | Append-only four-section session history |
| [ORK template](orkest/ORK.template.md) | Grounded feature tracker scaffold |

## Live trackers

Trackers live at `orkest/<topic>.imp.md` (lowercase DESCRIPTION_NAME), with
matching ID/frontmatter/H1; older `orkest/*-ORK.md` trackers remain readable.
Index them here as created. Completed trackers move to orkest/done; planned and
parked trackers remain distinct. Source evidence and actual tests establish state.

| Tracker | State | Description |
|---|---|---|

## Product documentation

Reference describes the verified current system; research describes possibilities;
design records intended architecture; archive preserves settled history. Product
docs remain in docs/. Harness history, trackers, handoffs, QA and procedures live
in docs/orkest/. Existing legacy paths remain readable until safe migration commits.

## Implementation trackers

- [OW-1: OPENWORLD_GOAL1](orkest/openworld_goal1.imp.md) — plan-only.
