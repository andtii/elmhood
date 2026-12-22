// A court match's sounds, made on the spot (no files): the stick on the ball, a shot, the boards,
// the post, a save, the whistle, the horn and the crowd at a goal. Through the soundscape's bus
// (section 26): the menu's volume and the ducking hold for them.
import { synth } from '../ambience/synth.ts';
import type { TeamEvent } from '@elmhood/sports';

const { tone, hiss } = synth({ tone: 0.008, hiss: 0.005 });

let boardAt = 0;

/** The sounds of what just happened on the court (`seat`: our side, for the crowd's cheer). */
export function courtSound(events: TeamEvent[], seat: number, sport?: (event: TeamEvent) => boolean) {
    for (const e of events) {
        if (sport?.(e)) continue;
        switch (e.k) {
            case 'shot': hiss(0.07, 0.5, 2400, 1.5); tone(900, 0.05, 0.25, 'triangle'); break;
            case 'pass': hiss(0.05, 0.25, 2000, 2); break;
            case 'take': hiss(0.03, 0.08, 3000, 3); break;
            case 'tackle': hiss(0.06, 0.3, 1400, 2); tone(500, 0.05, 0.12, 'square'); break;
            case 'board': {
                const now = performance.now();
                if (now - boardAt > 120) { boardAt = now; hiss(0.12, 0.3, 500, 1.2); tone(180, 0.1, 0.18, 'triangle'); }
                break;
            }
            case 'post': tone(1250, 0.6, 0.25, 'sine'); tone(1890, 0.4, 0.12, 'sine'); break;
            case 'save': hiss(0.1, 0.35, 700, 1); break;
            case 'whistle': tone(2300, 0.35, 0.18, 'square', 0, 1.02); tone(2350, 0.35, 0.1, 'sine'); break;
            case 'ot': tone(2300, 0.25, 0.18, 'square'); tone(2300, 0.5, 0.18, 'square', 0.35); break;
            case 'goal': {
                // the horn, and the crowd: louder for our own goal
                tone(196, 1.3, 0.22, 'sawtooth'); tone(247, 1.3, 0.16, 'sawtooth'); tone(294, 1.3, 0.12, 'sawtooth');
                hiss(2.2, e.team === seat ? 0.5 : 0.25, 900, 0.6, 0.1, 0.25);
                break;
            }
            case 'end': tone(2300, 0.3, 0.2, 'square'); tone(2300, 0.3, 0.2, 'square', 0.4); tone(2300, 0.8, 0.2, 'square', 0.8); break;
        }
    }
}
