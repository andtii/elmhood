# The song on the beach (`song.mp3`)

An instrumental rumba, 2 min 34 s, 113 beats a minute, A minor. Our own melody, reckoned out by `song.py` beside this file (30 December 2026): no recordings, no samples and no music service, so nobody else has rights in it. Its guitars are plucked strings in a guitar's body, worked out sample by sample; with them palmas, a cajón and a bass.

To make it again (Python 3 with numpy and scipy, and ffmpeg), in a folder outside the repo: `python3 song.py && ffmpeg -i rumba.wav -b:a 112k song.mp3`, and put it here: the game finds it by itself (`singer.ts`). The man at the synth moves to its beat (`lido.ts`, `BEAT`).
