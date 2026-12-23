# 77. The graffiti wall (core area `graffiti`)

A concrete wall by Älmhult's skatepark where a member makes a tag of a few stencils, one a day, that fades and is gone after a week (issue #832; the owner: stencils only). Design, and why nothing nasty can be made: `docs/design/graffiti.md`.

| What | Where |
|---|---|
| The rules and `/api/graffiti`: the stencils, colours, sizes and places by number, what is refused, one a day, fading, a full wall (pure but for its store, tested) | `packages/protocol/src/graffiti.ts`, `tools/scripts/graffiti.test.ts` |
| Its table in D1; forgetting tags a week old | `deploy/cloudflare/src/graffiti.ts`; in dev a file (`devAccounts`) |
| How the stencils look, painting a tag on the wall and as a small picture; measured in `stencils.test.ts` | `apps/client/src/graffiti/stencils.ts`, `TagPicture.tsx` |
| Where the wall stands and where each tag is on it (pure, tested) | `apps/client/src/graffiti/wall.ts` |
| The wall drawn and solid, its tags in one picture; asking for them near it | `Wall.tsx`; `state.ts` |
| The prompt (X) and the panel (`'graffiti'`) | `GraffitiHud.tsx` |
| Wiping one: by the wall, or "Taggar" on the admin page (`/api/admin/tag`, in the log) | `packages/protocol/src/admin.ts`, `apps/client/src/admin/Admin.tsx` |

- **A new stencil goes last** in `STENCILS`, none is moved or taken out (kept tags name them by number), and it must be compact: no letter, digit, circle, bar, arrow or cross, nor anything that becomes something else beside another. Never free drawing or text.
- The game server has no part in it. A tag is reported with the report about a player (`openReport(pid, name, { reason: 'tag', … })`), and a blocked player's tags are plain grey.
- A tag taken away keeps its day used until the week is over.
- **A new `/api` for members** takes who asks, the refusals and the body from `packages/protocol/src/member.ts` (`memberOf`, `whoAsks`, `bodyOf`), as the friends, groups, dots, reports and this do.
- Try `?pos=482.2,-787.4,1.57`; in dev it needs `JOIN_KEY` and an account.
