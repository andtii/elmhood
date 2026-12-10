# The townsfolk's voices and sounds

What the people of Älmhult say and the sounds around them: greetings, the weather, "oj!" when you
bump into someone, small talk, phone calls, dogs, prams, children, bicycles, joggers, shop doors,
cafés, schoolyards, crowds, and a car going by with the radio on. The game side is
`apps/client/src/folksound/` (AGENTS.md section 24).

| File | What |
|---|---|
| `folk.json` | The voices (ElevenLabs voice library, Swedish), every line by category, every sound with its prompt |
| `voice/<voice>/<category>.<hash>.mp3` | The voiced lines, about 120 per voice, and an `index.json` of what each was made from |
| `sfx/<sound>-<n>.mp3` | The sounds, a few takes each (loops are made to loop), and their `index.json` |
| `manifest.json` | What the game plays: each voice's clips by category, each sound's takes, with lengths. Written by `pnpm folk manifest`, never by hand |

## Changing them

1. Edit `folk.json`: a line in a category, a new category, a voice, a sound's prompt or takes.
2. `pnpm folk say` voices what is new or changed (needs `ELEVENLABS_API_KEY`, see `tools/scripts/folk.ts`;
   it asks for `--yes` above 1 500 characters). `pnpm folk sfx` makes new or changed sounds.
3. `pnpm folk manifest`, then commit the clips, their `index.json` and the manifest. `pnpm test` fails
   when the manifest and the clips disagree.

`pnpm folk status` shows what is made and what is left.

- Each voice says about a third of each category's lines (`share`, at least `min`), so two people
  with different voices rarely say the same thing the same way. A line's key is a hash of its words:
  adding a line doesn't rename the others.
- A new category needs the game to use it: `FolkSounds.tsx` picks categories by name.
- Tags like `[laughs]`, `[whispers]`, `[out of breath]` set how a line is said (eleven_v3); a line
  needs at least one word besides its tags.
- Children are heard through sounds (giggles, shouts, a schoolyard), not voiced lines.
- No holidays or celebrations of any kind (the owner's choice); `folkContent.test.ts` checks for the usual words.
