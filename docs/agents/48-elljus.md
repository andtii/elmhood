# 48. The lit track (core area `elljus`)

Klöxhultsrundan, the 2.4 km lit track from OK Älme's clubhouse: cross-country skiing from November to March (by the calendar, whatever the weather: the owner's choice), jogging the rest of the year.

| What | Where |
|---|---|
| Its line: hand-picked via points, the shortest way between them over OpenStreetMap's paths round the clubhouse (fetched by `pnpm fetch-trails`), pure, tested | `tools/pipeline/src/lit.ts` (`LIT_TRACKS`) |
| `town/elljus.gen.json` (one track per line), and the same track among the trails on the map | `pnpm build-trails` (`build-trails.ts`) |
| Following the track or not, the ski season (`SKI_MONTHS`, November to March), speeds, the glide (pure, tested) | `apps/client/src/elljus/track.ts`; checked five times a second in `state.ts`, used by `player/Player.tsx` |
| The figures' `jog` and `ski` (stride, kick and glide, the poles' push, panting that lasts after) | `apps/client/src/kuller/animate.ts`; the headband, skis and poles `elljus/gear.ts`, hung on by `kuller/avatar.ts` |
| Lamp posts every 40 m with their light (`addLamps`) and a collider, the start sign, in the ski season a groomed strip with two classic tracks; made in 100 m pieces near the player, each once its ground is loaded, drawn merged (two draw calls, one shadow) | `apps/client/src/elljus/Elljus.tsx` |
| The breath and the skis' swish and the poles, on the soundscape's bus | `apps/client/src/elljus/sound.ts` |

- Following the track (within 3.2 m of its line for 1.2 s, moving within about 37° of the way it runs; `follow` in `track.ts`) walking is jogging (3.6 m/s, Shift runs as usual), and in winter it is skiing: W pushes up to 4.6 m/s (7.5 with Shift), let go and the skis glide on. Crossing it changes nothing; farther than 4 m from its line the gear comes off. Not flying, riding, seated or in a game; held still (the map, a lobby, a game's screen) or after a jump the glide stops at once. `anim` is `jog` or `ski`, so others see it without a new message.
- The season goes by the town's date (`environment.date`, so `?date=2027-01-15` shows it), not the temperature or the snow: the groomed white strip is there all of November to March.
- **The ski area** (within `SNOW_AREA`, 300 m, of the track) has snow on the ground in the season whatever the forecast: while the player is there `snowHere.on` (`sky/weather.ts`) makes the weather `wintry` (white ground, snow instead of rain, −1 °C at most), easing in and out like any weather (about 20 s). It holds for everything that player sees, the houses and streets farther off too, not only the ground round the track; players elsewhere in town have the real weather, so two players on either side of the 300 m see different weather.
- Nobody has mapped the track itself in OpenStreetMap, so it is routed over the paths that are there (within 50 m of the real track). Mapping it (`route=fitness_trail`) and taking it from there is better. A part of it west of x −2000 lies outside the built tiles: it is drawn once those tiles are.
- Dev, in any build: `?track=jog` or `?track=ski` holds the season whatever the weather. `?probe=1` adds `__elmhood.elljus()`.
