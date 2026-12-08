# Pocket Watcher UI

React 19 + Vite + TypeScript frontend for Pocket Watcher (TanStack Query, React Router,
Tailwind/Radix UI, Recharts). The backend is the sibling repo `../pocket-watcher-api`.

## Commands

- `npm run dev` — dev server
- `npm run build` — typecheck (`tsc -b`) + production build
- `npm run lint` — ESLint

Keep `build` and `lint` clean before committing.

## Project docs and todos

Tasks, epics and design notes live outside this repo, in the project-docs Obsidian vault:
`../project-docs/Pocket Watcher/` (a sibling of this repo). Read its `CLAUDE.md` first.

- "Frontend todo #N" in code comments and commits is `PW-(100+N)` there
  (frontend #44 → PW-144); "backend todo #N" is `PW-N`.
- To complete a ticket: set `status: done` in its frontmatter (don't move the file), note what
  shipped, and append to `BUILDLOG.md`.

## Working conventions

- **Commit messages:** no `Co-Authored-By` trailer or any other Claude/AI attribution, even
  when default tooling suggests one.
- **Branches (maintainer decision 2026-12-08, same practice as Sharp Shooter).** Small fixes and
  docs may be committed straight to `main`. Features and multi-commit work go on a branch named
  `pw-N-short-slug` (N = the PW ticket number). Incomplete branch work may be pushed to share it
  between machines.
- **Merge, no PR.** This is a single-maintainer repo: never open a pull request. When the branch
  is done: run `npm run build` and `npm run lint`, review `git diff main...<branch>`, then
  `git switch main && git pull --ff-only && git merge --no-ff <branch>`. Merge only when the
  maintainer asks.
- **Don't push `main` unless asked.**
- **Inline comments are one line.** Longer explanation belongs in the file header or a
  JSDoc/docstring.
- **Before committing:** `npm run build` and `npm run lint` must pass.
- API timestamps are UTC; render them in the viewer's local time.
