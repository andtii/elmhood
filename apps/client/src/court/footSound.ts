// Football's sounds, made on the spot: the ball by how hard it is hit, the ground, a post that rings, gloves, the net,
// a referee's pea whistle, and the crowd (ambience/crowd.ts). Through the soundscape's bus.
import { out, synth } from '../ambience/synth.ts';
import { cheer, clapAlong, claps, Murmur, ooh } from '../ambience/crowd.ts';
import type { TeamEvent } from '@elmhood/sports';

const { tone, hiss } = synth({ tone: 0.003, hiss: 0.002 }, true);
const part = (v: number, most: number) => Math.min(1, Math.max(0, v / most));

/** A foot on the ball at `v` m/s: a dull thump, and the harder the more of a slap. */
function thump(v: number) {
    const k = part(v, 26);
    tone(118 + 50 * k, 0.1 + 0.07 * k, 0.24 + 0.42 * k, 'sine', 0, 0.42);
    tone(290 + 90 * k, 0.045, 0.1 + 0.16 * k, 'triangle', 0, 0.5);
    hiss(0.028 + 0.02 * k, 0.1 + 0.34 * k * k, 1500 + 900 * k, 0.9);
}
/** The whistle: two tones a little apart, and the pea that makes them trill. */
function whistle(len: number, at = 0) {
    const o = out(0.075, true);
    if (!o) return;
    const { ac, g } = o, t = o.t + at, v = ac.createGain(), pea = ac.createOscillator(), deep = ac.createGain();
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(1, t + 0.02);
    v.gain.setValueAtTime(1, t + len - 0.05); v.gain.exponentialRampToValueAtTime(0.0001, t + len);
    pea.frequency.value = 34; deep.gain.value = 95;
    pea.connect(deep); pea.start(t); pea.stop(t + len);
    for (const f of [2820, 3140]) {
        const s = ac.createOscillator();
        s.type = 'triangle'; s.frequency.setValueAtTime(f * 0.96, t); s.frequency.exponentialRampToValueAtTime(f, t + 0.05);
        deep.connect(s.frequency); s.connect(v); s.start(t); s.stop(t + len);
    }
    v.connect(g);
    hiss(len, 0.02, 3000, 2, at);
}

export class FootSound {
    private murmur = new Murmur();
    private heard = 0;
    private wait = 9;
    /** What just happened; `v`: how fast the ball goes, `side`: ours. */
    event(e: TeamEvent, v: number, side: number) {
        switch (e.k) {
            case 'shot': thump(Math.max(17, v)); break;
            case 'pass': thump(Math.min(12, Math.max(6, v * 0.6))); break;
            case 'take': thump(3.5); break;
            case 'tackle': hiss(0.24, 0.17, 2600, 0.7, 0, 0.05); thump(8); break;
            case 'board': if (this.fresh()) { const k = part(v, 18); tone(96, 0.16, 0.12 + 0.24 * k, 'triangle', 0, 0.7); hiss(0.07, 0.08 + 0.14 * k, 620, 1.1); } break;
            case 'post':
                // steel pipe: its partials are no octaves, and it goes on ringing
                for (const [f, l, g] of [[412, 1.1, 0.2], [1134, 0.9, 0.13], [2216, 0.6, 0.07], [3650, 0.3, 0.035]] as const) tone(f, l, g, 'sine');
                hiss(0.02, 0.4, 2600, 1); ooh(1.15);
                break;
            case 'save': tone(150, 0.09, 0.36, 'sine', 0, 0.55); hiss(0.05, 0.42, 1150, 0.8); ooh(); if (e.team === side) claps(26, 1.3, 0.1, 0.5); break;
            case 'whistle': whistle(0.42); break;
            case 'ot': whistle(0.22); whistle(0.55, 0.32); break;
            case 'goal':
                hiss(0.5, 0.26, 4300, 0.7, 0.05, 0.03); hiss(0.34, 0.12, 7600, 1.1, 0.12, 0.05); // the net
                cheer(e.team === side ? 1 : 0.8); // (whoever scored: they came to see goals)
                whistle(0.5, 0.75);
                break;
            case 'end': whistle(0.25); whistle(0.25, 0.4); whistle(0.95, 0.8); claps(70, 3.2, 0.13, 0.9); break;
            default: return false;
        }
        return true;
    }
    /** The ball comes down on the grass at `v` m/s. */
    bounce(v: number) { const k = part(v, 9); if (k > 0.1) { tone(104, 0.1, 0.24 * k, 'sine', 0, 0.55); hiss(0.05, 0.1 * k, 900, 0.8); } }
    /** A slide through the grass. */
    slide() { hiss(0.32, 0.13, 3000, 0.6, 0, 0.06); }
    /** Every frame: how near a goal it is going on, 0..1. */
    update(stir: number, dt: number) {
        this.murmur.update(stir, dt);
        // now and then they clap in time, sooner while it is exciting
        this.wait -= dt * (0.6 + stir);
        if (this.wait <= 0) { this.wait = 13 + Math.random() * 9; clapAlong(); }
    }
    private fresh() { const now = performance.now(), yes = now - this.heard > 120; if (yes) this.heard = now; return yes; }
    dispose() { this.murmur.stop(); }
}
