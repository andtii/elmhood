# 35. Moderators and admins (core area `admin`)

Design: `docs/design/admin.md`. Built so far: step 1, the admin page with players, bans, names, notes and the log.

| What | Where |
|---|---|
| The `/api/admin` API: who may do what (pure but for its store and the town, tested); what the page shares with it | `packages/protocol/src/admin.ts`, `adminTypes.ts` |
| Roles and bans on the player, what a banned player reads, addresses that make no new guests | `packages/protocol/src/accounts.ts` (`Role`, `isBanned`, `bannedText`, `addressKey`) |
| Its store: D1, columns added to tables already there (`ADDED`, `makeSchema`); tested on SQLite | `deploy/cloudflare/src/players.ts`, `tools/scripts/players.test.ts` |
| Orders from the Worker to the game server (who is online, put out, let in), signed with `JOIN_KEY` | `packages/protocol/src/jointoken.ts` (`signOrder`); `server/src/token.velt` (`checkOrder`), `server.velt` (`order`), `world.velt` (`drop`, `free`); `server/tests/orders.test.velt` |
| How the game server is doing (`/api/admin/server`): its minutes and what it can read of its container; a day of them, its starts, letting an empty server sleep; the rule for good or strained (all tested) | `server/src/stats.velt`, `machine.velt`, `wire.velt`, `feeds.velt`; `packages/protocol/src/serverKeep.ts`, `serverStats.ts` |
| Load tests ("Belastningstest", admins only): the test players, their groups and the leader, with all I/O passed in (pure, tested); the Durable Objects they run in on elmhood.com; the page | `packages/load/src/`; `deploy/cloudflare/src/loadTest.ts`; `apps/client/src/admin/Load.tsx` |
| Where a late snapshot lost its time, step by step, and the bottleneck a report names (pure, tested); what the server measures of it, only while test players are in town; a thread's processor time (C's, a native package of our own) | `packages/load/src/steps.ts`, `packages/protocol/src/loadSteps.ts`; `server/src/steps.velt`; `server/clock/` |
| The same against this checkout's server: `JOIN_KEY=dev pnpm run server`, then `JOIN_KEY=dev pnpm load --players 10 --minutes 1 --where torget` | `tools/scripts/load.ts`; the town it walks in: `loadtown.ts` |
| The same against a server in a Linux container with Cloudflare's limits (Docker; `--size lite`, `basic`, or `--cores 0.125 --memory 512`): what the live one carries | `tools/scripts/loadbox.ts` |
| The page, elmhood.com/admin/: its pages, their addresses and who has them (`pages.ts`, pure, tested), the menu (`Menu.tsx`: a side menu, a rail of icons, a phone's drawer), light and dark (`theme.ts`; every colour a variable in `admin.css`), the overview, the player table and panel | `apps/client/admin/index.html`, `apps/client/src/admin/` |
| Its page "Anmälningar": players' reports, the newest first (`GET /api/admin/reports`, section 20) | `Reports.tsx` there; `packages/protocol/src/report.ts` |
| Its pages under "Servern"; one asking for the server for them all (`serverFeed.ts`); a small curve over time with a limit, a readout and gaps, for any page (pure part tested) | `Server.tsx`, `serverText.ts` there; `apps/client/src/chart/` (`Curve.tsx`, `curve.ts`) |
| The first admin, and the owner | `deploy/cloudflare/set-admin.sh <email> [--owner \| --remove]` |
| The page in real browsers | `node tools/scripts/admin-check.ts` |

- A player's `role` is `''`, `moderator` or `admin`. On the page an admin gives and takes both roles. **The owner** (`players.owner`, only by `set-admin.sh --owner`) is an admin nobody acts on. Nobody acts on themselves, and a moderator acts on no staff. Every rule is the server's: the page only hides buttons.
- **Staff show their passkey.** `/api/admin` needs a session opened with one (`sessions.via`), at most 12 hours ago, and banning for good and roles one at most 15 minutes ago. A mailed code or Google lets a moderator into the game, not the page: whoever gets into their mailbox can't ban anyone, nor change how that account signs in. A new device gets its passkey from one that has it (`OTHER_DEVICE` in `account/passkey.ts`, `admin/OtherDevice.tsx`: a QR code).
- Putting someone out is a ban of ten minutes: the game server drops them and the Worker gives no token. Moderators ban for at most 7 days. The reason is shown to the player.
- A new source the server fetches from tells how it went with `feedSaid(name, ok, now)` (never the error's text: it may hold a key). A new number goes last in `rowOf` and `sampleOf`.
- A join token lives 5 minutes, so the game server itself holds a banned pid out for as long. **Never route `/orders` from outside** (`gamepaths.test.ts`).
- **A load test never runs against elmhood.com but from the page** (it costs the server what as many players would), and always stops by itself. Its limits and guesses: `docs/design/load-test.md`.
- Staff never see email addresses or chats. What they do is in `staff_log` for a year.
- The page is a Vite entry of its own, without the game's modules (as `/foto/`).
- Dev: with `JOIN_KEY` set, make an account and a passkey in the game, then set your player's `"role": "admin"` in `apps/client/node_modules/.elmhood-players.json`.
