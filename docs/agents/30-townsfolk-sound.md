# 30. Townsfolk voices (core area `townsfolk-sound`)

Content workflow: `town/folk/README.md`.

| What | Where |
|---|---|
| The voices, every line by category, every sound and its prompt | `town/folk/folk.json` |
| The clips, made once with ElevenLabs (~2 400 lines by 20 voices, ~100 sounds): not in git but in R2; each folder's `index.json` (committed) says what each was made from, its length and whether it is uploaded | `town/folk/voice/<voice>/`, `town/folk/sfx/` |
| What the game plays, with lengths | `town/folk/manifest.json`, written by `pnpm folk manifest` (never by hand) |
| The content tool: status, say (voice lines), sfx (make sounds), upload (to R2), manifest; which voice says which line (pure, tested; also checks the manifest matches the indexes and every clip it plays is in R2) | `tools/scripts/folk.ts` (`pnpm folk`), `folkContent.ts` |
| When people make a sound, and which (pure, tested) | `apps/client/src/folksound/rules.ts` |
| Who is near, written by the townsfolk each frame | `apps/client/src/folksound/near.ts` (`nearPush` in `townsfolk/Townsfolk.tsx`) |
| Clips and loops on the soundscape's bus; a passing car's radio | `apps/client/src/folksound/out.ts`, `carRadio.ts` |
| Ten updates a second: greetings, bumps, chats, dogs, prams, bicycles, doors, cafés, schoolyards, crowds | `apps/client/src/folksound/FolkSounds.tsx`; picking clips: `manifest.ts` |
| Serving `/folk/`: the manifest in the build; the clips from `town/folk` in dev, silent stand-ins in the browser check, and on elmhood.com from the R2 bucket `elmhood-radio` under `folk/` (the Worker's `FOLK_ROUTE`) | `folkFiles()` in `apps/client/vite.config.ts`, `deploy/cloudflare/src/worker.ts` |

- **A new clip** (`town/folk/README.md`): `pnpm folk say` / `pnpm folk sfx` make it in `town/folk/` (git ignores the mp3s), `pnpm folk upload` puts it in R2 (`pnpm exec wrangler login` first), `pnpm folk manifest`, then commit the `index.json` files and the manifest. `pnpm test` fails while a clip the manifest plays isn't uploaded.
- Local to each client, like the emote sounds: nothing goes over the network, and chance decides who says what. Who is near comes from the townsfolk as drawn (section 27), the commuters and animals (physics feeds), the cars (section 14) and the places (section 25).
- People greet you when you come up in front of them (by the hour, or about the weather from `environment`, or a word to you), wave back with a word, say "oj!" or "titta dig för!" when you bump or run into them, chat in pairs when two stand together, say hello passing each other, answer phones, cough, whistle; joggers puff and say hello out of breath.
- Dogs bark at deer, boar and rabbits within 25 m, at each other, now and then at nothing, and their owners hush them. Prams babble (and now and then cry), children giggle, a bicycle rings for a player in its way, shop doors tinkle (`town/places.gen.json`), cafés clatter while open, schoolyards are loud at break on weekdays, a crowd murmurs (the platform, the square, an event the calendar lists), and about one car in five passes with its radio on its station's schedule (section 23).
- Each person keeps one voice (of 20, a little higher or lower each). At most two talk at once; a voice carries 22 m. All of it goes through `ambienceBus()` (section 26): the "Omgivning" volume, the ducking and the muffling in halls hold for it.
- Children are heard through sounds, not voiced lines (the voice service won't design child voices). No holidays or celebrations in any line.
- `?folk=off` silences it (`?ambience=off` does too). `?probe=1` adds `__elmhood.townsound()`.
