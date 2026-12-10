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
| church bell | seven partials with a bell's ratios (hum, prime, minor third, fifth, octave, ...) |
| station chime | two notes |

## `clips/`: the station's announcements

29 short mp3s (about 220 kB together, each fetched the first time it is said), made by us with
Piper (`pip install piper-tts`) and the Swedish voice `sv_SE-nst-medium`, which KBLab at the
National Library of Sweden trained from scratch on NST's recordings, **CC0**
(<https://www.nb.no/sprakbanken/en/resource-catalogue/oai-nb-no-sbr-17/>). `clips/phrases.txt` has
each clip's name and words; a new destination is a new line there (`mot-<slug>`, see `slug` in
`town.ts`), rendered with

    echo "Tåget mot Malmö," | piper -m sv_SE-nst-medium.onnx --length-scale 1.08 -f x.wav
    ffmpeg -i x.wav -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,loudnorm=I=-18:TP=-2" -ar 22050 -ac 1 -b:a 40k mot-malmo.mp3
