# The sounds

Everything but the station's announcements is synthesized in the browser with Web Audio: no
recordings, no samples from anyone, so there is nothing to license or download.

| Sound | Made from |
|---|---|
| air, leaves, wind | pink noise through filters; gusts are slow noise on the gain |
| town | brown noise under 180 Hz, with a little tyre hiss |
| water | two bands of pink noise that come and go at different paces |
| rails | 100, 200 and 300 Hz (the overhead line) |
| rain, rain on a roof | pink noise and a few hundred random ticks, dull under the roof |
| crickets | 5 kHz ringing in short chirps |
| room | brown noise under 320 Hz (ventilation) |
| birds | one oscillator per song, gliding through notes written from how each species sounds (`songs.ts`) |
| footsteps, bus doors, train brakes | short puffs of filtered noise (`town.ts`) |
| cars, buses, trains | noise (and a low sawtooth engine for the bus) through a filter that opens with speed |
| the balloons' burners | brown and pink noise through a filter, shaken by slow noise played fast; a low thump as one catches |
| a fireplace that burns | the burner's noise, soft and dull, and dry snaps of noise in bouts, a pop now and then |
| wicker creaking | some fifteen tiny clicks through a narrow filter |
| garden mower; rake, broom, shovel | three low sawtooths and noise through a filter; puffs of noise, a stroke each, in time with the tool |
| church bell | seven partials with a bell's ratios (hum, prime, minor third, fifth, octave, ...) |
| station chime | two notes |

## `clips/`: the station's announcements

149 short mp3s (about 830 kB together, each fetched the first time it is said), the voice Karin from
ElevenLabs' voice library. `station.ts` puts them together, as a real station does: "Öresundståg mot
Malmö," "är försenat. Ny beräknad avgång, klockan" "tolv" "fyrtiofyra." The time always comes last,
so its clips can end the sentence.

`clips/phrases.txt` has a line per clip, `key|words|what is said just before` (the last only sets
the tone of voice). A new destination is a new `mot-<slug>` line ("Tåget mot ...", see `slug` in
`station.ts`), and `oresund-<slug>`, `krosatag-<slug>` or `pagatag-<slug>` if such a train goes there. Then

    pnpm station say                       # voices what is new or changed (needs ELEVENLABS_API_KEY)
    pnpm station say --only min-44 --again # another take of one that came out wrong

and commit the mp3s and `clips/index.json`.
