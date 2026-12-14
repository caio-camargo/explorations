# Launchpad as its own repo — plan
**Version**: v0.1.0 · **Author**: Caio Camargo + Claude · **Created**: 2026-12-14 · **Updated**: 2026-12-14
**Purpose**: What it takes to move Launchpad out of the `explorations` repo into a repo and folder of its own, and the
calls Caio has to make first. **Status**: proposal, nothing done. The folder tidy of 2026-12-14 (worktrees under
`C:/Users/caioa/dev/launchpad/`) is separate and already done: `ACTIVE_WORK.md` § Launchpad worktrees.

---

## Where things stand (measured 2026-12-14)

- Launchpad is `explorations/launchpad/` in the public repo `caio-camargo/explorations`: 277 tracked files there, 91
  in the rest of the repo. 2,704 of `main`'s 3,158 commits touch it.
- GitHub Pages serves `main` from the repo root, so the game is published under
  `caio-camargo.github.io/explorations/explorations/launchpad/` (the address follows from the Pages setting; not
  opened in this session).
- The root's shared files are mostly Launchpad's by now: `SESSION_LOG.md` (9,208 lines), `ACTIVE_WORK.md`,
  `LESSONS_LEARNED.md`, `docs/session-roles.md`, `.claude/skills/playtest/`, `.github/workflows/launchpad-tests.yml`.
- GitHub has 76 branches. Seven are not on `main`: `q19`, `q19-hdr`, `q251-wip`, `q477`, `q550-solids-slice-1`,
  `terrain`, `vehicle`. The rest are merged.
- Regent and Ur Plan already live this way (own private repo, own `AGENTS.md`, `merge.sh` as the gate).

## Calls for Caio

| # | Call | Options | Suggested |
|---|---|---|---|
| 1 | **History** | **a.** Keep it, rewritten so `explorations/launchpad/` becomes the repo root (`git filter-repo`, not installed here: `pip install git-filter-repo`). **b.** Fresh start from today's files, as Regent did; the old history stays readable in `explorations`. **c.** Copy the whole repo and delete the other explorations: no path changes, but the other stuff stays in history | a |
| 2 | **Public or private** | Public keeps a free Pages address. Private (as Regent and Ur Plan) ends the public page unless the plan is paid | Caio's |
| 3 | **The shared docs** | **a.** Carry `SESSION_LOG.md`, `ACTIVE_WORK.md`, `LESSONS_LEARNED.md`, the role briefs and the playtest skill with their history (filter-repo keeps several paths), and trim the non-Launchpad entries after. **b.** Start them empty and link back to `explorations` | a |
| 4 | **What `explorations` keeps** | **a.** A row in `explorations/README.md` pointing at the new repo, plus a one-line redirect page at the old address; the folder goes to `archive/`'s index as "moved". **b.** A frozen copy of the game at the split | a |
| 5 | **Branches** | Carry only the seven unmerged ones (each checked: still wanted?). The merged ones stay behind in `explorations` | as stated |
| 6 | **Folder layout** | `C:/Users/caioa/dev/launchpad/main` as the main clone beside its worktrees (`launchpad/<branch>`), which is today's container. Regent's layout (`dev/regent` + `dev/regent-ships`) is the alternative | `launchpad/main` |

## What changes with the move (call 1a)

- **Paths.** Every `explorations/launchpad/…` link in the docs loses its prefix (QUEUE, NOTES, ROADMAP, the role
  briefs, the skill). `check_docs.mjs` finds the broken ones. `hooks/pre-push`, the workflow's `working-directory` and
  `paths:` filter, `.gitattributes`' hooks line and the `PT_URL` default (`…:8799/launchpad/index.html`) name the old
  layout too.
- **Stills.** Sessions write to `output/launchpad/…` at the explorations root (git-ignored). The new repo gets its own
  `output/`; the existing stills are copied, not moved, until nothing links to the old place.
- **CI.** The workflow moves with the code. Its docs-only scope step and `check_numbers.mjs` compare against
  `origin/main`; both work unchanged once the paths are fixed.
- **Commit hashes change** (a rewrite). SESSION_LOG and NOTES cite hashes and CI run numbers: they keep pointing at
  `explorations`, so that repo must stay as it is, read-only for Launchpad.
- **The other machine** clones the new repo afresh; its worktrees are recreated.
- **Memory and settings.** Claude's per-project memory is keyed by folder, so the new folder starts without it: the
  ten notes are copied over. `.claude/launch.json` here is stale (it still names the Drive folder) and is rebuilt.

## Order of work

1. **Freeze**: no Launchpad session open on either machine; every branch pushed; `q477` merged or parked.
2. Build the new repo **in a scratch clone** from `explorations` (filter, move to root, fix paths, run
   `node test.mjs --jobs 4`, `check_docs.mjs`, `check_numbers.mjs`). `explorations` is not touched.
3. Create the GitHub repo, push `main` and the wanted branches, turn on Pages if public, watch CI go green.
4. Play it from the new address; run the robot (`playtest.mjs m1`).
5. Only then, in `explorations`: replace the folder with the pointer and the redirect, move the Launchpad parts of
   `ACTIVE_WORK.md` and the role briefs out, log it. One commit, revertible.
6. Second machine: clone, recreate worktrees. Unfreeze.

**Undo:** until step 5 nothing in `explorations` changes; deleting the new repo is the whole rollback. After step 5,
reverting that one commit restores the old state.

**Size:** steps 2 to 4 are one session's work; the path fixes are the long part.

---

## Version history

- **v0.1.0 (2026-12-14):** first draft, from the housekeeping session.
