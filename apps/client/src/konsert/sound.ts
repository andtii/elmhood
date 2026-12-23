// The concert's sound: our own radio songs from the stage, in step with everybody else's page (radio/inStep.ts), through
// the soundscape's bus: "Omgivning" sets its volume, it ducks under voices, and a room muffles it. One sound at a time:
// near the stage the radio and the music player wait; farther off, where they play, the stage is quiet.
import { ambienceBus } from '../ambience/bus.ts';
import { ambienceGain } from '../ambience/store.ts';
import { carry, panOf } from '../ambience/mix.ts';
import { music } from '../music/store.ts';
import { Deck, unlockDecks } from '../radio/deck.ts';
import { keepInStep, onDeck, type SongOn } from '../radio/inStep.ts';
import { musicTaken, takeMusic } from '../radio/ownMusic.ts';
import { radio } from '../radio/store.ts';
import type { RadioPlay } from '@elmhood/protocol';
import { HEARD } from './state.ts';

/** The radio waits from so near (m), and goes on again so far off. */
const TAKES = 52, GIVES = 60;
/** The next song is fetched so long before it begins (ms). */
const AHEAD = 20_000;
/** As loud as it gets, and within how far (m) it is that loud. */
const LOUD = 0.85, FULL = 11;

export class StageSound {
    private readonly bus = ambienceBus();
    private readonly gain: GainNode;
    private readonly pan: StereoPannerNode;
    private readonly decks: Deck[];
    private readonly unlocked: () => void;
    private readonly live = new Map<number, SongOn>();
    private hold: (() => void) | null = null;

    constructor() {
        const ac = this.bus.ac;
        this.gain = ac.createGain(); this.gain.gain.value = 0;
        this.pan = ac.createStereoPanner();
        this.gain.connect(this.pan).connect(this.bus.outdoors);
        this.decks = [new Deck(ac, this.gain), new Deck(ac, this.gain)];
        this.unlocked = unlockDecks(this.decks);
    }

    /** Four times a second: `d` m from the stage, which is (dx, dz) away; looking along (fx, fz). */
    update(set: readonly RadioPlay[], now: number, d: number, dx: number, dz: number, fx: number, fz: number) {
        const heard = ambienceGain() > 0 && !document.hidden && !musicTaken(this.hold);
        if (heard && d < TAKES) this.hold ??= takeMusic();
        else if (!heard || d > GIVES) this.quiet();
        const own = !this.hold && ((!!radio.station && !radio.blocked) || music.playing);
        const loud = !heard || own ? 0 : LOUD * carry(Math.max(0, d - FULL), HEARD - FULL), t = this.bus.ac.currentTime;
        this.gain.gain.setTargetAtTime(loud, t, 0.3);
        this.pan.pan.setTargetAtTime(0.7 * panOf(dx, dz, fx, fz) * Math.min(1, d / FULL), t, 0.2);
        for (const [at, l] of this.live) if (!loud || now > at + l.play.dur * 1000 + 500) { l.stop(); this.live.delete(at); }
        if (!loud || this.bus.ac.state !== 'running') return;
        for (const p of set) {
            if (now > p.at + p.dur * 1000 || now < p.at - AHEAD) continue;
            let l = this.live.get(p.at);
            if (!l) {
                const deck = this.decks.find((q) => !q.src);
                if (!deck) continue;
                this.live.set(p.at, l = onDeck(p, deck));
            }
            keepInStep(l, now);
        }
    }
    /** The radio and the player have the music again. */
    private quiet() { this.hold?.(); this.hold = null; }
    /** For the probe: how loud, whether the radio waits, and where in its file the song playing is. */
    probe() { const l = [...this.live.values()].find((x) => !x.el.paused); return { gain: this.gain.gain.value, hold: !!this.hold, playing: l ? l.play.song!.title : '', at: l?.el.currentTime ?? 0 }; }

    dispose() {
        this.quiet();
        this.unlocked();
        for (const l of this.live.values()) l.stop();
        for (const d of this.decks) d.dispose();
        this.pan.disconnect(); this.gain.disconnect();
    }
}
