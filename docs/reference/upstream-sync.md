# Working as a fork of God's Eye View

> How OPENWORLD stays current with [God's Eye View](https://github.com/bilawalsidhu/gods-eye-view) (GEV) without
> reading everything it ships. Updated: 2026-12-12

GEV moves fast: in the two days after our 2026-12-10 starting point it merged 37 changes (299 commits, 435 files). One
command says what that means for us:

```
cd D:/ware/openworld/game
npm run upstream
```

It fetches GEV's `main`, compares it with ours and prints a verdict. It never merges or edits anything.

## The rule: merge everything, read only what reaches us

- **We take all of GEV or none of it.** No cherry-picking and no deleting the parts we don't want. Each skipped or
  deleted piece would come back as a conflict in every later merge, while an unused file costs the game nothing: only
  what `game/` imports reaches players.
- **We never edit GEV's files** (OW-D2). That is why merges stay clean. The only exception is listed as `ourEdits` in
  [upstream.json](../../game/upstream.json): `.gitignore`.
- **So "what do we need?" is a reading question, not a merging one.** The check sorts every change by whether it reaches
  us, and we read that part only.

If we need GEV to behave differently, try these in order:

1. Wrap it on our side, inside `game/`.
2. Send the fix to GEV as a pull request, and get it back with the next merge.
3. Edit the file here, add its path to `ourEdits`, and write the reason in the commit. Expect conflicts there.

## What the check prints

| Section | Meaning | What to do |
|---|---|---|
| BLOCKERS | a merge conflict, a GEV file we edited, an export the game imports that is gone, or uncommitted work in the way | fix before merging |
| NOTES | an export moved or a planned one is gone, or the recorded commit is out of date | read |
| READ: code the game uses | touches a file behind something `game/` imports, however deep | read the pull request |
| READ: licences, data and media | touches GEV's licence files, bundled data or `public/` | check [recon.md](../../game/docs/recon.md) still holds, above all its "never ship" list |
| READ: dependencies | GEV's packages or Node version changed | check licence and size |
| SKIM: code we plan to use | the same, for the parts listed as `planned` | skim the titles |
| NEW: exports | parts GEV now publishes | ideas only |
| IGNORE | everything else: a count, or the full list with `--all` | nothing |

The verdict is `UP TO DATE`, `CLEAR` (nothing reaches us), `REVIEW` (merges cleanly, read first) or `BLOCKED`.

"Uses" is worked out from the real imports of `gods-eye-view/...` in `game/`, so it needs no upkeep. Today the game
imports nothing from GEV, so only the `planned` list gives results. That list comes from
[plan v2](../research/openworld-plan-v2-2026-12-12.md) §3: edit it in `upstream.json` when the plan changes.

The check cannot see a change in behaviour behind an unchanged export, or a GEV feature that is broken on the day we
merge. Our tests and a look at the game cover that.

## When

- **Check** weekly, and at the start of every goal.
- **Merge** once per goal, before its work starts, so every lane builds on the same GEV. Merge sooner only for a fix we
  need. Being behind is fine; merging in the middle of a goal is not.

## How to merge

Work on `main`, with no other session committing in this checkout until step 5 is done.

1. Run `npm run upstream` in `game/`. Fix any blockers, then read what it tells you to read.
2. From the repository root, run the `git merge --no-ff --no-commit <commit>` line it printed. It names an exact commit,
   so you merge what you read.
3. In `game/`, run `npm ci`, `npm test` and `npm run test:e2e`. If GEV's packages changed and the game imports GEV by
   then, run `npm ci --omit=dev` at the root first.
4. In `game/`, run `npm run upstream -- --record`. It writes the merged commit to `upstream.json`, which the
   [hygiene test](../../game/tests/repo-hygiene.test.ts) uses to prove GEV's files are untouched. Do this after the
   tests: until the merge is committed, that test still compares with the old commit.
5. Stage `game/upstream.json` and commit. In the message, name the GEV commit and anything you read that matters to us.
   Run `npm test` once more, then push.

If step 3 fails, run `git merge --abort`. Nothing was committed, and we stay on the old GEV until it is sorted out.

**Never squash or rebase an upstream merge.** Git would forget that we have those commits and offer them all again.

## Other options

| Command, in `game/` | Use |
|---|---|
| `npm run upstream -- --all` | also list the ignored changes |
| `npm run upstream -- --to v0.5.0` | judge a release tag or a commit instead of `main` |
| `npm run upstream -- --no-fetch` | work offline |

In a fresh clone, add the remote once. The second line makes an accidental push to GEV fail:

```
git remote add upstream https://github.com/bilawalsidhu/gods-eye-view.git
git remote set-url --push upstream DISABLED
```
