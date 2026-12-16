// Badminton's sounds, made on the spot (no files): the racket's swish, the shuttle off the strings
// (a crack for a smash, a tick for a net shot), the net, the shuttle on the floor, a point's
// whistle, the end. Through the soundscape's bus (section 26), like the court games'.
import { synth } from '../ambience/synth.ts';
import type { BadEvent } from './sim.ts';

const { tone, hiss } = synth({ tone: 0.005, hiss: 0.004 });

export function badSound(events: BadEvent[], seat: number) {
    for (const e of events) {
        switch (e.k) {
            case 'swing': hiss(0.16, 0.18, 1800, 0.8, 0, 0.06); break;
            case 'hit':
                if (e.shot === 'smash') { hiss(0.06, 0.6, 3000, 1.2); tone(1400, 0.05, 0.3, 'triangle', 0, 0.6); }
                else if (e.shot === 'net' || e.shot === 'drop') { tone(2200, 0.03, 0.18, 'triangle'); hiss(0.03, 0.2, 4000, 2); }
                else { tone(1700, 0.04, 0.28, 'triangle', 0, 0.8); hiss(0.05, 0.35, 3200, 1.5); }
                break;
            case 'net': hiss(0.18, 0.3, 700, 0.7); break;
            case 'land': hiss(0.05, 0.25, 1200, 1.5); tone(300, 0.04, 0.12); break;
            case 'point': tone(e.side === seat ? 880 : 520, 0.18, 0.12, 'sine', 0.15); if (e.side === seat) tone(1320, 0.2, 0.1, 'sine', 0.3); break;
            case 'end': tone(660, 0.25, 0.15); tone(880, 0.25, 0.15, 'sine', 0.2); tone(1100, 0.5, 0.15, 'sine', 0.4); break;
        }
    }
}
