# 34. Photo jobs (core area `photos`)

Street View doesn't show the backs of houses, and some of it is old. So builders photograph the
real thing, and each place they photograph becomes a numbered job.

**"Fix photo job 12"** means:

1. `pnpm photos get 12` (from any checkout; `fix photo job 12, hål 3` is one stop of a round): the photos and `brief.md` in `data/photos/12/`. Read the brief: which building, which tile, what each photo shows, how wide each side really is, what was guessed before.
2. Look at every photo (the Read tool shows them).
3. Claim the brief's tile and build in its lane (sections 2 and 5). `data/photos/` is one checkout's own: run `get` again in the new worktree, or read them where they are.
4. Compare, before and after: with `pnpm dev` and `pnpm run server` running in the tile's worktree, `pnpm photos compare 12` puts each photo beside the game from the same spot, in `data/photos/12/compare/`. Look at every pair. A phone's place and compass are off: when the two don't show the same thing, `--photo <k> --pose x,z,bearing[,up]` stands somewhere else (it prints the pose it used).
5. In `refs.md`: "photo job 12" and its date, what is no longer a guess, what still is.
6. When the pull request is merged: `pnpm photos done 12 --pr <number>`.

**The photos are private and this repository is public.** Never commit one, put one in a pull request or send one anywhere. Write nothing about people, number plates, names on doors or what is seen through windows.

| What | Where |
|---|---|
| The `/api/photos` API: jobs, photos, who gets in, limits (pure, tested); admins as for `/api/admin` (`photoAdmin`) | `packages/protocol/src/photos.ts`, `admin.ts` |
| Which building and which side a photo shows, what a side is called (pure, tested) | `packages/protocol/src/photoview.ts` |
| Storing them: D1 and the private R2 bucket `elmhood-photos` (EU) | `deploy/cloudflare/src/photos.ts`; in dev files (`devPhotos` in `apps/client/vite.config.ts`) |
| The page, elmhood.com/foto/: map, viewfinder, which side each photo shows, sending | `apps/client/foto/index.html`, `apps/client/src/foto/` |
| A round: stops, and what each photo shows (pure, tested) | `apps/client/src/foto/round.ts` |
| Photos kept on the phone until the server has them (tested) | `apps/client/src/foto/outbox.ts` |
| `pnpm photos list`, `get`, `done`, `open`; the brief (pure, tested) | `tools/scripts/photos.ts`, `photosBrief.ts` |
| `pnpm photos compare`: where each photo stands (pure, tested); playing the game there; the camera held still (`__elmhood.look`) | `tools/scripts/photosView.ts`; `photosGame.ts`; `apps/client/src/player/pin.ts` |
| Setting it up; the agents' key | `deploy/cloudflare/set-up-photos.sh` |

- **Admins only.** Nothing under `/api/photos` answers but to an admin, signed in with a passkey within 12 hours (the rule of `/api/admin`, section 35), or to the agents' key. The page asks an admin to sign in with their passkey when it has to; nobody gets a key. Agents' key is `PHOTO_KEY` in `server/.env` (the main checkout's does for every worktree), made by `set-up-photos.sh agent-key`: only for `pnpm photos`, never in a page.
- The page is a second Vite entry, without three.js or any of the game: it must open fast outdoors. Don't import the game's modules into it. The game's menu has "Fotografera här" for an admin, and the admin page links to it (Fotojobb).
- **A round** ("Runda" on the page) is a walk photographed stop by stop as one job, like a disc golf course hole by hole, over as many tiles as it crosses. Each photo has its stop ("Hål 3") and, on a disc golf course, what it shows (Utkast, Fairway, Korg, Skylt). The brief sorts them by stop, with the place each was taken from, and names the tiles; `pnpm photos compare 12 --stop "Hål 3"` compares one stop. Discgolf has two, 9 and 18 holes, each ending at its last. Another kind of round is a line in `ROUNDS` and a button in `Foto.tsx`.
- **A building has four sides**, however many corners: its walls sorted by which way they face. A phone's position is 3..10 m off and its compass 10..20°, so a photo's side is a guess, which a tap corrects.
- Photos are drawn anew as JPEGs (3000 px at most) before they are sent, so nothing the camera wrote in the file goes with them.
- A visit (its photos, note and place) is in the browser's IndexedDB from the first shot; a picture leaves it only when the server has it. Sending goes on by itself when the signal comes back. The page's ids for jobs and photos make a retry harmless.
- `compare` shows the photo's date and hour, kept within daylight (a phone brightens dusk, the game doesn't), under clouds (`--weather`). A picture picked from the phone has no place: it stands straight out from the side it shows.
- Dev: `/foto/` under `pnpm dev` (anybody is an admin there, unless `JOIN_KEY` turns accounts on), `pnpm photos … --dev`. The camera needs https or localhost, so a phone can only try it on elmhood.com.
