# 23. Radio (core area `radio`)

Design and stages: `docs/design/radio.md`. Content workflow: `town/radio/README.md`.

| What | Where |
|---|---|
| Stations, songs to make in Suno, DJ talk, jingles, beds, ads (parody, promo, real) | `town/radio/` (`stations/<id>/`, `ads/`, `radio.json`) |
| The voice clips, rendered once with ElevenLabs and committed (~1 600 mp3s), with what each was made from | `town/radio/voice/<station>/`, `voice/ads/`, each with an `index.json` |
| What the game plays: every clip with its length, the songs that are made, the ads | `town/radio/manifest.json`, written by `pnpm radio manifest` (never by hand) |
| The content tool: status, clips, say (render), add (a song), report, manifest | `tools/scripts/radio.ts` (`pnpm radio`), pure parts in `radioContent.ts` (tested, also checks the manifest matches the clips) |
| What a DJ says for the time and the weather (pure, tested) | `packages/protocol/src/radioTalk.ts` |
| The schedule: hour blocks, the format clock, song order, ads, reports (pure, tested) | `packages/protocol/src/radio.ts` |
| `GET /weather`: SMHI's forecast, one cache for everyone (pure, tested) | `packages/protocol/src/weather.ts`; answered by the Worker's Durable Object (`WORKER_PATHS`) and a Vite middleware |
| The player, the panel (zone D), the now-playing banner (zone B), Y | `apps/client/src/radio/` (`store.ts`, `player.ts`, `Radio.tsx`, `radio.css`) |
| Serving `/radio/`: copied into the build, served from `town/radio` (songs from `data/radio/songs`) in dev | `radioFiles()` in `apps/client/vite.config.ts` |
| Songs on elmhood.com: the R2 bucket `elmhood-radio` (binding `RADIO`), answered by the Worker at `/radio/songs/*` | `deploy/cloudflare/src/worker.ts` (`SONGS_ROUTE`), made once by `deploy/cloudflare/set-up-radio.sh`, filled by `pnpm radio upload` |

- Like trains, the radio is not a network thing: every client computes what each station plays from the manifest and the server clock (`serverNow()`), so everyone tuned to a station hears the same thing at the same moment. A station's hour depends only on the hour and the manifest.
- **Caching.** Every voice clip is served under its content hash (`/radio/clips/<station>/<key>.<hash>.mp3`, the manifest's `hashes`; `immutable` through the build's `_headers`), songs under their hashed file names, so a release fetches again only what changed; the manifest itself is revalidated every time. The player keeps the clips on air and next (`ahead` in `apps/client/src/radio/cache.ts`, pure, tested) in the browser's Cache Storage (`files.ts`, `elmhood-radio-clips`), at most 400, dropping what the manifest no longer plays, and holds only those few decoded in memory. Songs come from the music player's song cache (section 43, `songCache`) when kept, and the radio asks it for the next song once that starts within 4 minutes (`radioSongs`); else they stream. A song more than 0.25 s off the schedule is nudged back by its speed (±3 %, one speed until it is in step: every change can be heard), and jumps only beyond 1.5 s, to audio that has come. **Songs play on two kept `<audio>` elements** (`deck.ts`), unlocked in the first tap: Safari refuses a new element a few seconds after a tap, so never make one per song. A game with music of its own takes it with `takeMusic()` (`radio/ownMusic.ts`): the radio and the music player wait until it gives it back. The plain `/radio/voice/` names stay in the build for pages still running the one before.
- The radio is off until the player picks a station (Y, or the menu's Radio). Y goes to the next station, then off. The choice and the volume are kept in localStorage (`elmhood:radio`). `?radio=off` hides it.
- A new song: `pnpm radio add <file> --song <id>` (mp3 at the radio's loudness, its length into the song's `.md`), `pnpm radio upload` (to R2: `wrangler login` needed), `pnpm radio manifest`, commit. The audio itself is never committed.
- The DJ's intro and outro for every planned song (status not `idea`) are voiced ahead, from its title and artist, so a made song needs no new clips.
- After changing anything in `town/radio/` that is voiced (a song's title or artist too): `pnpm radio say --station <id>` (needs `ELEVENLABS_API_KEY`; costs characters, asks above 1 500), then `pnpm radio manifest` (it writes each clip's hash: `pnpm test` fails when one is stale), and commit the clips, their `index.json` and the manifest. `pnpm test` fails when the manifest and the clips disagree.
- No holidays or celebrations of any kind (Christmas, New Year, midsummer, …) in songs, talk or ads: the owner's choice.
- Dev: `?probe=1` adds `__elmhood.radio()` and `__elmhood.tune(id)`. The browser check's `radio` step uses them (section 17).
