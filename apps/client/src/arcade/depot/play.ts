import { synth } from '../../ambience/synth.ts';
import { VANDSKIVAN, Vandskivan } from '../games/vandskivan.ts';
import type { Game } from '../games/types.ts';
import { Depot } from './view.ts';

export const definition = () => VANDSKIVAN;
export const view = (_game: Game, canvas: HTMLCanvasElement, start: () => void) => new Depot(canvas, start);

const { tone, hiss } = synth({ tone: .012, hiss: .026 });
export function begin(game: Game) {
    if (!(game instanceof Vandskivan)) return;
    game.sound = cue => {
        switch (cue) {
            case 'tick': tone(230 + game.aim * 44, .09, .09, 'triangle', 0, .55); break;
            case 'whistle':
                hiss(.44, .08, 950);
                for (const f of [440, 554]) tone(f, .31, .035, 'sine', .02, 1.04);
                break;
            case 'brake': hiss(.63, .11, 1850); break;
            case 'warning': tone(720, .2, .07, 'triangle'); break;
            case 'miss': tone(178, .62, .13, 'triangle', 0, .38); hiss(.43, .14, 430); break;
            case 'win':
                hiss(.31, .08, 1200);
                (game.sent % 5 ? [523, 784] : [523, 659, 784, 1047]).forEach((f,i) => tone(f,.48,.08,'sine',i*.086));
        }
    };
    game.sound('whistle');
}
