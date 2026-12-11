# TODO.md — Active Sprint

> Current sprint: **Sprint 0 — Bootstrap**
> Sprint goal: adopt ghostdev and ship the first IMPL.
> Reset each sprint cycle. Completed sprints roll up into [CONTEXT.md](CONTEXT.md).

---

## Sprint 0 — Bootstrap

### Adopt the methodology

- [ ] BOOT.1 — Run `bin/orkest-init` (`-Execute` / `--execute`) to activate Claude Code, Codex and Grok wiring, then trust the Codex hooks once in `/hooks`.
- [ ] BOOT.2 — Fill in [CONTEXT.md](CONTEXT.md): stack, first locked decision (with date + rationale), first milestone row.
- [ ] BOOT.3 — Append the bootstrap entry to [LOGBOOK.md](orkest/LOGBOOK.md) (four sections: Accomplished / Decisions / Blockers / Next).
- [ ] BOOT.4 — Edit [README.md](README.md) (`docs/README.md`) — replace placeholder lines with your project name and one-line description.
- [ ] BOOT.5 — Read [DOCS-PROTOCOL.md](DOCS-PROTOCOL.md) end-to-end. ~15 minutes.

### Ship the first feature

- [ ] BOOT.6 — Pick a real feature with multi-session scope. Copy `FEATURE-IMPL.template.md` → `docs/{FEATURE}-IMPL.md`.
- [ ] BOOT.7 — Fill in the IMPL header + `## Open Questions` (Rule 13 — ≤3, resolved or default-accepted before P1 starts).
- [ ] BOOT.8 — Run the operating loop: plan section for any phase touching 2+ source files → tick checkboxes → `/qa-pass` → `/logbook-append` → commit.

---

## Sprint Notes

Replace this whole section with your real sprint sections as the project grows. The shape: per-sprint header, grouped checkboxes by track, `BOOT.N` style phase IDs.

## Implementation queue

- [OW-1: OPENWORLD_GOAL1](orkest/openworld_goal1.imp.md) — OW-1.1, OW-1.2, OW-1.3, OW-1.4, OW-1.5 Shipped (unattended run); waiting for a person to review and promote.
