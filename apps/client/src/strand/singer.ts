// The song on the beach: `song.mp3` beside this file (song.md says how it is made), on and off for as long as one is there, heard
// from the man at the synth (keysMan.ts). Without the file nobody plays, and nothing is asked for. The
// radio and the music player wait meanwhile, as for the town's other music (radio/ownMusic.ts).
import { ambienceBus } from '../ambience/bus.ts';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { takeMusic } from '../radio/ownMusic.ts';
import { songAt, songClear, songPan } from './lido.ts';

const SONG: string | undefined = Object.values(import.meta.glob<string>('./song.mp3', { query: '?url', import: 'default', eager: true }))[0];
/** He plays as one steps in (nothing is asked for before that), rests so long between (s), and is so loud. */
const REST = 14, LOUD = 0.6;

export class Singer {
    private deck: Deck | null = null;
    private readonly ends: (() => void)[] = [];
    private next = 0;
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
        deck.el.addEventListener('ended', () => { if (deck.src) this.next = NaN; });
        this.ends.push(takeMusic(), unlockDecks([deck]), () => { deck.dispose(); out.disconnect(); air.disconnect(); side.disconnect(); });
    }

    /** Every frame: `t` s since one came. */
    tick(t: number): void {
        if (!this.deck || !this.src) return;
        if (Number.isNaN(this.next)) this.next = t + REST;
        if (t < this.next) return;
        this.next = Infinity;
        this.deck.load(this.src);
        this.deck.play();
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
    get song(): number { const el = this.deck?.el; return this.next === Infinity && el && !el.paused && !el.ended ? el.currentTime : NaN; }

    dispose(): void { for (const e of this.ends.splice(0)) e(); this.deck = null; }
}
