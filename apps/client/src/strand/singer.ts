// The song on the beach: `song.mp3` beside this file (song.md says how it is made), over and over for as long as one is there, at the same place in it for
// all who are (lido.ts `roundAt`: whoever comes in comes into the middle of it, and it begins again for nobody), heard from the man at the synth (keysMan.ts). Without the file nobody plays, and nothing is asked for. The
// radio and the music player wait meanwhile, as for the town's other music (radio/ownMusic.ts).
import { ambienceBus } from '../ambience/bus.ts';
import { serverNow } from '../net/clock.ts';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { keepInStep, onDeck, STEP, type SongOn } from '../radio/inStep.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { roundAt, SONG_S, songAt, songClear, songPan } from './lido.ts';

const SONG: string | undefined = Object.values(import.meta.glob<string>('./song.mp3', { query: '?url', import: 'default', eager: true }))[0];
/** So loud he plays, from as one steps in (nothing is asked for before that). */
const LOUD = 0.6;

export class Singer {
    private deck: Deck | null = null;
    private readonly ends: (() => void)[] = [];
    /** the round that is on, or the next one while he rests */
    private on: SongOn | null = null;
    private looked = -Infinity;
    private out: GainNode | null = null;
    private side: StereoPannerNode | null = null;
    private air: BiquadFilterNode | null = null;

    constructor(private readonly src = SONG) {
        if (!src) return;
        const { ac, outdoors } = ambienceBus(), out = this.out = ac.createGain(), side = this.side = ac.createStereoPanner(), air = this.air = ac.createBiquadFilter();
        out.gain.value = 0;   // (`from` says how loud)
        air.type = 'lowpass';
        out.connect(air).connect(side).connect(outdoors);
        const deck = this.deck = new Deck(ac, out);
        this.ends.push(takeMusic(), unlockDecks([deck]), () => { this.on?.stop(); deck.dispose(); out.disconnect(); air.disconnect(); side.disconnect(); });
    }

    /** Every frame. */
    tick(): void {
        const now = serverNow();
        if (!this.deck || !this.src || Math.abs(now - this.looked) < STEP) return;
        this.looked = now;
        const at = roundAt(now);
        if (this.on?.play.at !== at) {
            this.on?.stop();
            this.on = onDeck({ kind: 'song', src: this.src, at, dur: SONG_S }, this.deck);
            this.on.since = 0;   // (at once, rather than wait for sound a little ahead: it glides into step)
        }
        keepInStep(this.on, now);
    }

    /** Where it comes from, each frame: he is `dx` m east and `dz` m south of who listens, and they look `yaw`. */
    from(dx: number, dz: number, yaw: number): void {
        if (!this.out || !this.side || !this.air) return;
        const d = Math.hypot(dx, dz);
        this.out.gain.value = LOUD * songAt(d);
        this.air.frequency.value = songClear(d);
        this.side.pan.value = songPan(dx, dz, yaw);
    }

    /** How far into the song it is (s); NaN while it rests. */
    get song(): number { const el = this.on?.el; return el && !el.paused && !el.ended ? el.currentTime : NaN; }

    dispose(): void { for (const e of this.ends.splice(0)) e(); this.deck = null; }
}
