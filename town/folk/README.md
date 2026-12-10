# The townsfolk's voices and sounds

What the people of Älmhult say and the sounds around them: greetings, the weather, "oj!" when you
bump into someone, small talk, phone calls, dogs, prams, children, bicycles, joggers, shop doors,
cafés, schoolyards, crowds, and a car going by with the radio on. The game side is
`apps/client/src/folksound/` (AGENTS.md section 30).

| File | What |
|---|---|
| `folk.json` | The voices (ElevenLabs voice library, Swedish), every line by category, every sound with its prompt |
| `voice/<voice>/<category>.<hash>.mp3` | The voiced lines, about 120 per voice. Not in git: in R2, and on the computer that made them |
| `sfx/<sound>-<n>.mp3` | The sounds, a few takes each (loops are made to loop). Not in git either |
| `voice/<voice>/index.json`, `sfx/index.json` | Committed: what each clip was made from, its length, and whether that take is in R2 (`up`) |
| `manifest.json` | What the game plays: each voice's clips by category, each sound's takes, with lengths. Written by `pnpm folk manifest`, never by hand |

## Changing them

1. Edit `folk.json`: a line in a category, a new category, a voice, a sound's prompt or takes.
2. `pnpm folk say` voices what is new or changed (needs `ELEVENLABS_API_KEY`, see `tools/scripts/folk.ts`;
   it asks for `--yes` above 1 500 characters). `pnpm folk sfx` makes new or changed sounds.
3. `pnpm folk upload` sends the clips that aren't in R2 yet to the bucket elmhood.com serves them
   from (`elmhood-radio`, under `folk/`; needs `pnpm exec wrangler login` to the Cloudflare account).
4. `pnpm folk manifest`, then commit the `index.json` files and the manifest (git ignores the mp3s).
   `pnpm test` fails when the manifest and the indexes disagree, or when a clip the manifest plays
   isn't in R2, so a release never names a clip it can't serve.

`pnpm folk status` shows what is made, what is left and what isn't uploaded.

- `pnpm dev` plays the clips from `town/folk/` on your computer. Without them (a fresh clone) the
  townsfolk are silent in dev; elmhood.com plays them from R2 (the Worker answers `/folk/*`). The
  browser check gets silent stand-ins of each clip's length (`ELMHOOD_FOLK_STANDIN`).
- A clip made again keeps its name: it is uploaded again over the old one, and browsers keep the
  old take for up to a day.

- Each voice says about a third of each category's lines (`share`, at least `min`), so two people
  with different voices rarely say the same thing the same way. A line's key is a hash of its words:
  adding a line doesn't rename the others.
- A new category needs the game to use it: `FolkSounds.tsx` picks categories by name.
- Tags like `[laughs]`, `[whispers]`, `[out of breath]` set how a line is said (eleven_v3); a line
  needs at least one word besides its tags.
- Children are heard through sounds (giggles, shouts, a schoolyard), not voiced lines.
- No holidays or celebrations of any kind (the owner's choice); `folkContent.test.ts` checks for the usual words.
