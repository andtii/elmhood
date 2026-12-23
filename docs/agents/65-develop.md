# 65. Develop board (core area `develop`)

**Dev** in the admin page's menu (`elmhood.com/admin/#dev`, a card: `#dev/12`; `#epics`, `#pull-requests`) is the project's own simple board, for admins only, in the admin page's menu and design: every GitHub issue (epics too) and every open pull request as the same kind of card, with a work type (Epic, Story, Bugg, or PR) and a category, in Backlog, Pågår or Klart, dragged between them (`develop/drag.ts`; pull requests stay in Pågår while open). Epics stand above the columns, and whole on a page of their own with their checklist and issues (`develop/epics.ts`, pure, tested); a story or bug is tied to one with a line `Del av #n` and carries its name as a label. Admins make new issues of each type from the board. From a card an admin moves it, sets its type or epic, assigns it to another admin, or sends it to Claude, which starts a Claude Code session on it. Design: `docs/design/develop.md`.

| What | Where |
|---|---|
| Sorting issues (type, category, status), the API, assigning, mail, Claude (pure but for what is handed in, tested) | `packages/protocol/src/develop.ts`, `developTypes.ts` (the page's types), `developSample.ts` (dev without a token) |
| Assignments in D1, the daily forgetting | `deploy/cloudflare/src/develop.ts` |
| `/api/develop`, only for admins | `deploy/cloudflare/src/worker.ts` (`developApi`) |
| The board, the epics and the pull requests: three pages of /admin/ (`src/admin/Admin.tsx` mounts them) | `apps/client/src/develop/Develop.tsx`, `develop.css` |
| The banner in the game ("Dags att jobba!"), in the HUD's one banner (`hud/Banner.tsx`, also "En ny version av spelet finns") | `apps/client/src/tasks/TaskNotice.tsx` |
| GitHub's REST API, one way for the board, the notice board's notes and the wishes | `packages/protocol/src/githubRest.ts` |
| Tables made once per Worker isolate (`onceSchema`, also photos) | `deploy/cloudflare/src/schema.ts` |

- **Pull requests find their epic by themselves** (`.github/workflows/pr-epic.yml`, `tools/scripts/pr-epic.ts`, rules in `packages/protocol/src/prEpic.ts`): when CI starts on a pull request without a line `Del av #n`, it gets one: the epic of an issue it names, else the epic most of its files are about (`EPIC_PATHS`; town tiles 12 or more tiles out are Utökning av samhällen). Write `Del av #n` yourself to choose. An epic made on the board (+ Ny epic) names its own folders in the form, kept in the issue as a section `### Mappar` (`pathsOf`), and those count before `EPIC_PATHS`.
- **GitHub is the state.** The labels say the type (`epic`, `story`, `bug`; else it is guessed) and `pågår`; closed issues are Klart. An open pull request that names `#n` (as "Önskan: #n" does) puts its issue in Pågår, and so does the label `claude`. Only the assignments are kept by the game (D1, `privacy.ts` says so).
- **Who gets in:** only admins see it (moderators don't), and every call under `/api/develop` wants an admin signed in with a passkey within 12 hours, as `/api/admin`. `/api/develop/mine` and `/seen` answer an admin about their own assignments and nobody else anything.
- **Without a token** the board reads the public repository (lists kept 5 minutes, the last ones when GitHub says no) and greys out what would write; assigning still works. Open pull requests are shown on their epics by the workflow's rules (`pullCards`), without writing anything.
- **Secrets** (`deploy/cloudflare/set-develop.sh`, from `server/.env`): `DEVELOP_GITHUB_TOKEN` (fine-grained, this repository, Issues read and write, Pull requests read), and for Claude `CLAUDE_ROUTINE_ID` and `CLAUDE_ROUTINE_TOKEN` (a routine with an API trigger). Without the Claude ones the button says Claude isn't connected.
- Dev: without `DEVELOP_GITHUB_TOKEN` the board shows made-up issues; to be an admin, set your player's `"role"` to `"admin"` in `node_modules/.elmhood-players.json` and sign in with a passkey at `localhost`. Mails are printed by the dev server.
