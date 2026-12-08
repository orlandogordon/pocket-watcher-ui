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
- **Main vs. branch:** a change expected to fit in one commit goes straight to `main`; a feature
  expected to span several commits gets a branch and a PR.
- **Don't push unless asked.**
- **Inline comments are one line.** Longer explanation belongs in the file header or a
  JSDoc/docstring.
- **Before committing:** `npm run build` and `npm run lint` must pass.
- API timestamps are UTC; render them in the viewer's local time.
