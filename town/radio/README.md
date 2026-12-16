# The radio's content

Everything the Elmhood radio plays is written down here: what to make in Suno, what the DJs say,
the ads, and the rendered DJ and ad clips (`voice/`, committed: about 45 KB each). Song audio never
goes into git (it lives in `data/radio/songs/`, git-ignored, and later in the R2 bucket). How the radio works in the game: `docs/design/radio.md`.

```
town/radio/
  radio.json                      shared settings: TTS model, ads and news voices, loudness, SMHI url, ad limits
  stations/<id>/
    station.json                  name, frequency, colour, sound, the DJ (persona + ElevenLabs voice), format clock, intro/outro lines
    songs/NN-<slug>.md            one song to make in Suno: Style block, Lyrics block, status
    jingles.md                    sung station jingles to make in Suno (then trimmed)
    beds.md                       instrumental beds the DJ talks over
    talk/links.txt                spoken idents and DJ links (ElevenLabs)
    talk/phrases.txt              the DJ's own words for the weather and greetings
  ads/
    parody/  promo/  real/        made-up ads, the game's own promos, paid spots later (ads/README.md)
  voice/<station>/<key>.mp3       rendered speech, one file per clip, and index.json (what each was rendered from)
  voice/ads/ad.<id>.mp3           rendered ads
  covers/<song>-<hash>.jpg        the music player's covers (pnpm radio cover), committed
```

Stations: **Möckeln FM** 94,3 (dansband, schlager; DJ Tobbe), **Pendel 104** 104,0 (synthpop for
anyone on the move; DJ Saga), **Rallarradion** 88,7 (visor, folk-rock; DJ Brage), **Källaren** 99,1 (Swedish
hip-hop, lo-fi; DJ Sam), **Skogsradion** 91,5 (ambient, almost no talk; DJ Louise).

Songs are in **Swedish and English**, about half each (instrumentals aside); the Style block ends
with "Swedish lyrics" or "English lyrics". The DJs, idents and ads speak Swedish. **No holidays or
celebrations**: no Christmas, New Year, midsummer, Easter or other holiday songs, tags or greetings
(the owner's choice). Seasons (summer, winter) are fine.

## Making a song

1. Open a song file, e.g. `stations/mockeln/songs/01-sommarnatt-vid-mockeln.md`.
2. In Suno: Custom mode. Paste the **Style** block into "Style of Music", the **Lyrics** block into
   "Lyrics", the title into "Title". (Instrumentals: turn on Instrumental.) Generate until a take is
   good, and download it.
3. `pnpm radio add ~/Downloads/<file>.mp3 --song mockeln-01` (mp3 or wav): makes an mp3 at the
   radio's loudness in `data/radio/songs/`, writes its length and file name into the song's `.md`
   and sets `status: made`. It plays in `pnpm dev` from then on.
   The DJ's intro and outro for every planned song are voiced already (from its title and artist);
   rename a song and `pnpm radio say --station mockeln` voices them again. Then `pnpm radio upload`
   (to the R2 bucket elmhood.com plays songs from; `wrangler login` once), `pnpm radio manifest`,
   and commit the `.md`, the new clips and the manifest. The audio is never committed: **keep your
   downloads**.
4. A cover for the music player (optional; without one it draws its own):
   `pnpm radio cover <picture> --song mockeln-01` makes a 600 × 600 JPEG in `covers/` and names it
   in the song's `.md`. An album: `album: <name>` in the frontmatter. Then `pnpm radio manifest` and
   commit the cover too. The words the player shows are the **Lyrics** block (without the `[tags]`):
   if Suno sang something else, correct them there, and run `pnpm radio manifest` again (the hash
   of the words is in it: their file's name, so browsers keep them for good).
5. Write the Suno model and plan in the song's Notes (the rights record: songs made on a paid plan
   are yours to use publicly).

`status`: `todo` (not made yet) → `made` (you have the audio) → `added` (in the radio's manifest,
stage 1). `pnpm radio status` counts them per station.

Want a different song? Edit the lyrics, or add a file: next free number, the same frontmatter,
`id: <station>-NN` unique. `pnpm test` checks every file reads (and that a Style block is at most
200 characters, which every Suno model takes).

## What the DJs say

All speech is rendered once with ElevenLabs and kept as clips; the game plays them back. Nothing is
spoken live, so it costs nothing per listener and sounds the same for everyone.

- **Live talk** (`packages/protocol/src/radioTalk.ts`): the greeting (part of day and weekday; no
  holidays), the time to five minutes ("Klockan är fem i halv nio",
  144 clips), the temperature (−30..+35, 66 clips), the sky (all 27 SMHI weather symbols, starry
  variants at night) and the wind. The game picks the clips from the clock and SMHI's forecast for
  Älmhult, so the DJ is always right about the time and the weather. A station's
  `talk/phrases.txt` gives its DJ their own words (`sky.fog | Dimman ligger som gröt över Möckeln...`);
  without a line, the default text in radioTalk.ts is used. A repeated key is a variant.
- **Idents and links** (`talk/links.txt`): `ident.NN` and `link.NN`, never a time, weather or song.
- **Song intros and outros**: made from `station.json`'s `talk.intro` / `talk.outro` and each song
  that is `made` ("Det var Kvällsbandet med Sommarnatt vid Möckeln!").
- **Ads**: `ads/*/*.md`, the `## Script` block, with the ads voice from `radio.json`.

ElevenLabs v3 audio tags work in all of them: `[excited]`, `[laughs]`, `[whispers]`, `[softly]`,
`[pause]`...

```sh
pnpm radio clips --station mockeln --missing     # what is left to render, with the text
pnpm radio say --station mockeln --dry-run       # how many characters it would cost
pnpm radio say --station mockeln --yes           # render (only new or changed clips)
pnpm radio say --ads --yes                       # the ads
pnpm radio report --station mockeln --render     # what Tobbe says right now, as data/radio/report-mockeln.mp3
```

The key: `ELEVENLABS_API_KEY` in the environment or in `server/.env` (git-ignored). About 300 clips
and ~12 000 characters per station; a clip is only rendered again when its text or voice changes.
