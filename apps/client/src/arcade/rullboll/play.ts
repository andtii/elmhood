import { synth } from '../../ambience/synth.ts';
import { RULLBOLL, Rullboll } from '../games/rullboll.ts';
import type { Game } from '../games/types.ts';
import { LaneView } from './view.ts';

export const definition = () => RULLBOLL;
export const view = (_game: Game, canvas: HTMLCanvasElement, start: () => void) => new LaneView(canvas, start);

const { tone, hiss } = synth({ tone: .004, hiss: .009 });
export function begin(game: Game) {
    if (!(game instanceof Rullboll)) return;
    game.waitForRelease = true;
    game.sound = cue => {
        if (cue === 'roll') {
            hiss(.81, .12, 340);
            tone(78, .54, .08, 'triangle', 0, 1.65);
        } else if (cue === 'jump') tone(210, .16, .055, 'sine', 0, 2);
        else if (cue === 'knock') {
            hiss(.06, .09, 1300);
            tone(180, .1, .14, 'triangle', 0, .52);
        } else {
            const notes = cue === 'double' ? [523, 659, 784, 1047, 1568] : cue === 'win' ? [659, 988] : [330, 247];
            notes.forEach((f, i) => tone(f, .48, .09, 'sine', i * .083));
        }
    };
}
