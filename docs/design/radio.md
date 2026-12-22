# Radio in Elmhood

Lane `core:radio` (proposed). Status: **stage 1 playing, talk only until songs are added**. Built
so far: the content folder (`town/radio/`: stations, every song to make in Suno, DJ scripts, ads),
every DJ and ad clip voiced (`town/radio/voice/`), the live-talk phrase engine
(`packages/protocol/src/radioTalk.ts`), the schedule (`radio.ts`) and the weather (`weather.ts`,
`GET /weather`), all tested, `pnpm radio` (status, clips, say, add, report, manifest), and in the
game the player, the panel, the now-playing banner and Y (`apps/client/src/radio/`). Questions for
the owner are marked **(?)** and collected at the end.

**What stage 1 does differently from the plan below**, for now: voice clips and ads are decoded
whole and started on the AudioContext's clock (short files, exact timing, no range requests);
songs stream through `<audio>`. There are no beds yet, so a report's slot (as long as the DJ's
longest report) ends in a short silence, and with no songs a station plays its clock round after
round as talk (a report at most every 10 minutes, ads at most 2 minutes an hour). Hours are filled
with whatever still fits (songs are tried in the day's order), and the rest of the hour is silence
until beds arrive. Song files are served in `pnpm dev` from `data/radio/songs/`, and on elmhood.com
by the Worker from the R2 bucket `elmhood-radio` once it exists (`deploy/cloudflare/set-up-radio.sh`,
then `pnpm radio upload`).

A handful of made-up local stations play original songs (written by the owner in Suno), with
idents, DJ links and fake local ads between them, the way the radio in a GTA game does. You tune in
with a radio wheel, hear the station anywhere you walk, and hear it from the world too: out of
a passing car, from the speakers of the event trailer on Stortorget, in the station's waiting
hall. **Every player hears the same song at the same moment**: a station is "live", not a playlist
that starts when you press play.

## Who decides what is playing: the clock, like trains and deer

**A station is a deterministic schedule. Every client computes what is on air from the station's
manifest and the server clock (`serverNow()`), then plays that file from the right second.** No
audio streaming server; the files are plain static files fetched with HTTP range requests.

| | Live stream (Icecast/Liquidsoap container) | Playlist per player | **Clock schedule of static files** |
|---|---|---|---|
| Everyone hears the same thing | roughly (each client buffers differently, 2–10 s apart) | no | **yes, within ~0.1 s** (the server clock) |
| "Now playing" and "up next" | needs metadata side channel | trivial | **pure function of time** |
| Server cost | a process encoding 24/7 per station, egress through the Worker | none | **none**: files from R2, free egress |
| Positional radios in the world (cars, trailer) in sync for everyone | no | no | **yes** |
| Late joiner | joins the stream | starts at song 1 | **joins mid-song, at the right second** |
| Live DJ show by the owner | yes | no | later, as an override (stage 5) |
| Works offline / in dev | needs the container | yes | yes (dev serves files from `data/radio/`) |

It is the same pattern as trains, buses, commuters and wildlife: nothing to send over the network,
and every client agrees by construction.

## Stations

Four or five to start, each with a sound Suno does well and an Älmhult flavour. Names and
frequencies are made up (?).

| Station | Freq | Sound | Notes |
|---|---|---|---|
| **Möckeln FM** | 94,3 | dansband, schlager, Swedish pop | named after the lake; Saturday-night energy, the trailer's default |
| **Pendel 104** | 104,0 | synthpop, Europop, upbeat electro | for commuters; heavier rotation in the rush hours (06–09, 15:30–17) |
| **Rallarradion** | 88,7 | Swedish visor, folk-rock, americana | railway town songs; songs about the tracks, the station, the forest |
| **Källaren** | 99,1 | Swedish hip-hop, lo-fi beats | late evening and night heavier |
| **Skogsradion** | 91,5 | ambient, lo-fi, soft instrumental | almost no talk; good under voice chat |
| (later) **Lokalen** | 101,8 | talk: news, traffic, events from the game's own data | stage 4 |

A station is one folder of tracks plus a **format clock** (see Programming). A song can be on
more than one station.

## The content: Suno to the game

### What the owner makes

| Kind | What it is | From |
|---|---|---|
| `song` | 2–4 min, the station's sound | Suno (custom lyrics, style prompt per station) |
| `ident` | 3–10 s sung or spoken station name ("Möckeln FM — nittiofyra komma tre!") | Suno (short custom lyrics, then trimmed), or recorded |
| `bed` | an instrumental loop to talk over; **elastic length** (see below) | Suno instrumental, trimmed to a loop |
| `link` | DJ talk between songs, 5–30 s, and spoken idents | ElevenLabs (eleven_v3), one voice per DJ, rendered once |
| `talk` | live talk clips: greeting, time, temperature, sky, wind (see Live talk) | ElevenLabs, rendered once per DJ |
| `ad` | 15–30 s ad: parody, promo or (later) real | ElevenLabs ads voice, optional Suno jingle tag |
| `news` | top-of-the-hour bulletin | stage 4, same clip method (ElevenLabs news voice) |

The files to make are all written down in `town/radio/` (its README.md is the workflow): per
station a `station.json` (sound, DJ persona and voice, format clock), `songs/NN-*.md` (title,
made-up artist, Suno Style and Lyrics blocks, `status: todo → made → added`), `jingles.md`,
`beds.md`, `talk/links.txt` and `talk/phrases.txt`; and `ads/{parody,promo,real}/`.

**Rights (?).** Songs made on a paid Suno plan are the creator's to use commercially; songs made on
the free plan are not. Suno changed its terms more than once in 2025–26, so check the current terms
and keep a note per track of the plan and date it was made (`origin` in the manifest). Only the
owner's own tracks go on air: no covers, no other people's music, no real businesses in the ads.

### The ingest tool: `pnpm radio`

```sh
pnpm radio add ~/Music/suno/sommarnatt.mp3 --station mockeln --kind song \
    --title "Sommarnatt vid Möckeln" --artist "Kvällsbandet" --tags summer,evening
pnpm radio add ident-mockeln.wav --station mockeln --kind ident
pnpm radio list [--station mockeln]       # what's in the manifest, lengths, loudness
pnpm radio preview mockeln --at "2026-12-24 18:00"   # print the schedule around a time
pnpm radio upload                          # new files to R2 (needs the R2 token)
```

`tools/scripts/radio.ts` (pure logic in `radioIngest.ts`, tested):

1. **Loudness**: two-pass `ffmpeg loudnorm` to −16 LUFS integrated, −1.5 dBTP, so stations and
   tracks are the same level (Suno output varies a lot).
2. **Trim** leading and trailing silence; keep `cue` points: `in`, `out` (Suno songs often end with a
   long fade or a strange tail: `--out 3:12` cuts it with a 2 s fade), and optional `intro` (where
   the vocals start, so a DJ link can talk over the intro, stage 3).
3. **Encode** two files: AAC-LC 128 kb/s `.m4a` with `+faststart` (plays everywhere, seekable at
   once) and Opus 96 kb/s `.webm` (smaller where it plays). The client picks with `canPlayType`.
4. **Name** each file by the hash of its content (`radio/3fa9c1d2.m4a`), so it is cached forever.
5. **Write** the entry in `town/radio/manifest.json` (committed): id, station(s), kind, title,
   artist, duration in ms (measured from the encoded file, not the source), cue points, loudness,
   tags, file hashes, origin. The originals and encoded files never go into git (`data/radio/`,
   git-ignored).

What exists today: `pnpm radio add <file> --song <id>` keeps the file in `data/radio/songs/` and
sets `status: made`; steps 1–5 come with stage 1.

### Where the files live

**Voice clips** (DJ talk, idents, links, ads: ~1 600 files, ~45 KB each, ~70 MB) are rendered once
and **committed** in `town/radio/voice/`, so they are never paid for twice; the client build copies
them as static assets (well within Cloudflare's 25 MiB per file). **Songs** are larger and stay out
of git:

A Cloudflare **R2** bucket (`elmhood-radio`, made once by `deploy/cloudflare/set-up-radio.sh`):
free egress, 10 GB free (≈ 1 000 songs). `pnpm radio add` makes each song an mp3 at the radio's
loudness named `<id>-<hash>.mp3`, `pnpm radio upload` puts it in the bucket, and the Worker answers
`/radio/songs/*` itself from the binding `RADIO` (`SONGS_ROUTE` in `worker.ts`), with `Range` support
and `Cache-Control: public, max-age=31536000, immutable` (a new mix is a new name), so the game
server's container is never woken. In `pnpm dev` a Vite middleware serves `data/radio/songs/`.

## Programming: what is on air at time t

Pure, tested: `packages/protocol/src/radio.ts` (`hourPlan`, `plays`, `onAir`; shared, so the server can answer "what's on" for a
future `/radio` status or the Lokalen news without a browser).

**Hour blocks.** Each station's day is cut into fixed hours of Swedish local time (the same clock as
traffic, `clock.ts`). Hour *h* is filled from the station's **format clock**, e.g. Möckeln FM:

```
:00  ident
     song, song, link, song, song
:20  ad break (2 ads) + ident
     song, song, link(+bed), song
:40  ad break (1 ad) + ident
     song, song, song, link(+bed) … to :60
```

**Fixed hour boundaries, elastic beds.** Songs don't add up to exactly 60 minutes. The DJ link that
closes the hour is spoken over a `bed`, and the bed is the slack: it is cut (with a fade) to fill the
hour to the second. So the top of the hour is always at :00 (the news can start there), and the
schedule for hour *h* never depends on hour *h − 1*'s timing, only on its songs.

**Song order.** Per station and Swedish date, a seeded shuffle (integer hash, like traffic: same in
every browser) of the songs allowed that day (tags: `summer` June–
August, `night` heavier 00–05, rush-hour weighting on Pendel 104). Hours take songs from that order
in turn. No song repeats within `min(3 h, songs − 1)`: the day's order starts with a rotation that
avoids yesterday evening's last songs. With few songs (the first weeks) the rule relaxes on its own.

**Crossfade.** Each item has `mixIn` (default 1.5 s for songs, 0 for idents): the next item starts
that much before the current one ends. The schedule is built with the overlaps, so it is still exact.

```ts
type OnAir = { item: Track; startedAt: number /* server ms */; offset: number /* s into file */;
               next: Track; nextAt: number };
onAir(manifest, station, serverNowMs): OnAir   // pure; O(items in one day), cached per hour
```

## Live talk: the right time and the real weather

GTA's DJs say nothing true. Ours say the time and Älmhult's weather right, without any speech
being made live: every sentence a DJ could need is rendered once, as a clip, and the game picks the
clips. A clip is a whole sentence, because sentences joined by a short pause sound natural and
glued-together words don't.

| Clip | Keys | Count per DJ |
|---|---|---|
| greeting | `greet.<morning/day/evening/night>.<sun..sat>` (the night names the coming day); no holidays or celebrations, by the owner's choice | 28 |
| time | `time.HH.MM`, 12-hour, to five minutes: "Klockan är fem i halv nio." | 144 |
| temperature | `temp.m30` … `temp.0` … `temp.p35`: "Just nu är det minus tre grader i Älmhult." | 66 |
| sky | `sky.<name>` for each of SMHI's 27 weather symbols, `sky.clear.night` and `sky.mostlyclear.night` after sunset | 29 |
| wind | `wind.fresh` (8–13 m/s), `wind.hard` (14–24), `wind.storm` (25+), nothing when calm | 3 |

`report(at, weather)` (pure, tested) gives the keys for a moment: greeting, time, and with weather
the temperature, sky and wind. Each DJ has their own words in `talk/phrases.txt` (Tobbe: "Dimman
ligger som gröt över Möckeln..."), with variants picked by the hour, and falls back to the default
sentence in `radioTalk.ts`. Time and temperature are never reworded: they are facts.

**The weather.** SMHI's open point forecast for Älmhult (`snow1g`, CC BY 4.0, no key, hourly rows
ten days ahead). `GET /weather` answers with the rows from three hours ago to twelve ahead, from one
cache for everyone (`packages/protocol/src/weather.ts`): SMHI is asked at most every 30 minutes and
only while someone asks, failures wait a minute doubling to an hour, the last good forecast is kept
6 hours, and the reply is always 200 (no rows: the DJ says the time only). On elmhood.com the
Worker's Durable Object answers it (a `WORKER_PATHS` entry, like `/notes`: no container woken), in
dev a Vite middleware. The client asks only while the radio plays, every 15 minutes. `weatherAt(forecast,
t)` takes the row that covers `t`, so every client says the same thing for the same report. The
same feed can later drive the game's own sky (rain, snow, fog).

**Fitting the schedule.** A report's spoken length depends on the words, but the schedule may not
depend on the weather. So a `report` item in the format clock is a fixed slot (20 s) spoken over a
bed: the clips start one after another, the bed fills the rest and fades.

**Open text later.** Things with no fixed vocabulary (an event's title, an idea-wall note) can't be
clips made ahead. Stage 4 can render them once when they first appear (the Worker calls ElevenLabs,
stores the clip in R2 by the hash of its text, every client fetches the same file), within a
character budget a day.

## Ads

Ad breaks (`ads:N` in a station's clock) are filled from `town/radio/ads/`:

- **parody**: made-up Älmhult businesses (Glans-Gunnars Biltvätt, Pizzeria Rälsen, Älgsäkra
  Försäkringar...). Banner: **Reklam (på skoj)**.
- **promo**: the game itself (the idea wall, the event screen, games).
- **real**: paid spots, later. A real ad plays only when `approved: true` and today is within its
  `from`..`to`; `maxPerHour`, `maxPerDay`, `weight`, `stations`, `dayparts` limit it; the banner says
  **Reklam · <advertiser>** with its `link`. Rules and template: `town/radio/ads/real/README.md`.

Which ad fills a break is a seeded pick (station, hour, break) among the eligible ads by weight, never
the same ad within 30 minutes, at most 2 minutes of ads an hour (`radio.json`). Skogsradion has no
ads.

**Counting plays.** Because the schedule is deterministic, "when did ad X air" is computable for any
period. "How many heard it" needs listeners: the client can report its tuned station with its state
(one small number, already sent at 15 Hz), the server counts listeners per station per minute, and a
report multiplies the two. That is the number an advertiser pays for. Stage 5.

## Playback in the client

`apps/client/src/radio/`:

| File | What it does |
|---|---|
| `schedule.ts` | wraps `onAir`, caches the current hour per station |
| `player.ts` | one **deck pair** (two `<audio>` elements, A/B) per *audible* station; loads the next item ~20 s ahead, crossfades on the schedule |
| `mix.ts` | the Web Audio graph: decks → station bus → personal gain / world panners → master radio gain → ducking → destination |
| `speakers.ts` | world speakers near the player (cars, trailer, halls, tile speakers), at most 3 audible, nearest first |
| `RadioWheel.tsx`, `RadioPanel.tsx`, `NowPlaying.tsx` | the HUD (below) |
| `store.ts` | the tuned station, volume, settings (`elmhood:radio` in localStorage) |

- **Joining mid-song.** Tuning in sets `currentTime = offset` once the file's metadata is in
  (range request, `+faststart`). Drift is checked when tuning, after the page becomes visible again,
  and every 2 s; more than 0.25 s off → nudged by its speed, more than 1.5 s → one seek, to audio that
  is there already. Below that, leave it alone: the shared clock itself wobbles by that much.
- **One source per station, many outputs.** Hearing Möckeln FM in your ears and from a car is the same
  deck through two paths, so it is always perfectly in step and fetched once.
- **One AudioContext** for the radio, kept running with `keepAudioRunning` (`voice/unlock.ts`). A
  context that isn't running (no gesture yet on iOS) shows "Tryck för ljud" on the now-playing
  banner instead of failing silently.
- **Ducking.** The radio drops −10 dB while you hold talk (Q) and while a nearby voice is heard
  (`Voice.tsx` already measures levels), back over 1 s. On by default ("Sänk radion vid prat").
  The mic's echo cancellation keeps your own radio out of your voice.
- **Hidden page.** The radio pauses when the page is hidden (the game isn't running, and it saves
  phone data); on return it resyncs to where the station is now, like a real radio.
- **Data.** 128 kb/s is ~58 MB an hour. The radio is **off until the player picks a station** (no
  surprise data use), world speakers fetch only within their radius, and with `Save-Data` world
  speakers are off.

## Where you hear it

| Source | Who hears it | How |
|---|---|---|
| **Your radio** (personal) | you only, in your ears (not positional) | the wheel / panel; off by default |
| **Car radios** | everyone near the car | a car's station is an integer hash of its id: ~30 % have one on (more in summer: windows down), audible within ~15 m, low-passed (inside a car), positional on the car. Same for everyone, from the cars' shared ids (section 14) |
| **The event trailer** on Stortorget | everyone within ~40 m | its speakers play Möckeln FM (?), quieter at night (22–07 silent) |
| **The station's waiting hall** | inside the hall | Pendel 104, soft, through the hall's ceiling |
| **Tile speakers** | per tile | a tile lane can add `town/tiles/<id>/radio.ts` exporting `radioSpeakers(heightAt)`: `{ x, y, z, station, radius, gain, hours? }` (a pizzeria, a kiosk, a garage), found by path like `halls.ts` and `commuters.ts`: no shared list |
| **A boombox** (stage 5) | everyone near it | a loose prop (section 13): carry it, put it down, change its station; the station rides in the prop's state |

At most three world sources play at once (nearest and loudest first); the rest are silent. Your own
radio plays over the top; while it is on, world speakers on *the same* station are muted (no echo)
and others are lowered.

Other players: a player with their radio on wears small headphones (?) and their `Peer` state carries
the station, so you could "Lyssna med" (listen along) from their card on the map. Stage 5.

## HUD

All labels Swedish. Follows section 21: a feature gets a slot, not a position.

- **The radio wheel** (hold **Y**; gamepad: hold LB): a ring of station logos over the dimmed game,
  centre shows "Av" and the station under the pointer with what it is playing right now. Move the
  mouse / stick toward a station, release to tune. A **tap** on Y goes to the next station (GTA-style
  cycling); the ring order is the wheel order. The wheel is a full-screen overlay outside `.hud`
  (like the events view), so the overlap check leaves it alone.
- **Now playing** (zone B, one banner, 4 s): when you tune in and when a new song starts on your
  station: logo, station name and frequency, "Låt — Artist". Calm mode keeps it short; photo mode
  hides it.
- **The radio panel** (zone D, `openPanel('radio')`, from the menu: "Radio"): the station list
  with what is on each right now, the song's progress, **"Sedan:"** the next two items (the schedule
  makes this free), volume, "Högtalare i stan" (world speakers on/off), "Sänk radion vid prat".
- **Touch**: no hold-wheel; the menu's "Radio" opens the panel, and a swipe left/right on the
  now-playing banner changes station.
- **Help**: `['Y', 'radio (håll: välj kanal, tryck: nästa)']`.

## Budget

- CPU: one schedule lookup per station per second, two `<audio>` elements per audible station (at
  most four stations: yours plus three world sources), a few gain/panner nodes. No per-frame work
  besides moving ≤ 3 panners (the same as the plane rumble).
- Memory: media elements stream; nothing is decoded whole into an `AudioBuffer` except idents (< 10 s).
- Network: only what you hear, ~1 MB a minute; files cached forever by hash.
- R2: free tier covers storage and reads for a long time (Class B reads: 10 M a month free).

## Stages

1. **One station, your ears.** Manifest + `pnpm radio add/list/upload`, R2 + `/radio/*` in the Worker,
   `onAir` (pure, tested: no repeats, hour boundaries, crossfades, DST changes), the deck player,
   the radio panel and the now-playing banner. Songs and idents only.
2. **All stations and the wheel.** Format clocks, links over beds, ads, tags (seasons, night, rush
   hour), the wheel (Y / LB), ducking under voice.
3. **The world.** Car radios, the trailer, the hall, `radio.ts` tile speakers; DJ talk-over intros.
4. **Live talk and Lokalen.** The report (greeting, time, weather) on every station from
   `GET /weather` (stage 1 can already play time-only reports); Lokalen's news at the top of the hour
   from the game's own data: train delays (`/trains`: destinations and minutes as clips), buses,
   today's events (`/events`, rendered once per event).
5. **Social.** Boombox prop, "Lyssna med", the owner's live show as an override (a live HLS stream
   announced by the server replaces the schedule for its hour), maybe idea-wall shoutouts.

Each stage gets a browser-check step: a page tunes in, and two pages report the same item and offset
(±0.2 s) at the same server time.

## Questions for the owner

1. **Stations**: are these five right? Names, sounds, how many songs each to start (stage 1 works with
   ~8 songs; rotation feels fresh from ~25 per station).
2. ~~DJ voices~~: ElevenLabs Voice Library voices, one per DJ (`station.json`), chosen by the owner.
3. **Suno plan**: songs made on a paid plan? (Decides whether they can be on a public site.)
4. **Ads**: parody ads for made-up Älmhult businesses: OK, and what tone?
5. **Default on?** Off until picked (proposed), or Möckeln FM on quietly for new players?
6. **World radios**: car radios and the trailer: fun, or too much noise with voice chat?
7. **Headphones** on players listening to the radio: yes / no?
8. **Key**: Y free and fine? (Q is talk, R is carry, so GTA's Q cycling isn't available.)
