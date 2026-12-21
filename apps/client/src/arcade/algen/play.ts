import { synth } from '../../ambience/synth.ts';
import { ALGEN, Algen } from '../games/algen.ts';
import type { Game } from '../games/types.ts';
import { ForestView } from './view.ts';

export const definition = () => ALGEN;
export const view = (_game: Game, canvas: HTMLCanvasElement, start: () => void) => new ForestView(canvas, start);

const { tone, hiss } = synth({ tone: 0.006, hiss: 0.008 });
export function begin(game: Game) {
    if (!(game instanceof Algen)) return;
    game.sound = (cue) => {
        if (cue === 'crash') {
            hiss(0.36, 0.14, 520);
            tone(210, 0.55, 0.13, 'triangle', 0, 0.28);
        } else if (cue === 'turn') hiss(0.074, 0.042, 890);
        else if (cue === 'jump') tone(265, 0.26, 0.1, 'sine', 0, 2.7);
        else {
            const pitch = [392, 494, 587, 659, 784][game.combo - 1]!;
            const notes = cue === 'season' ? [392, 494, 587, 784, 988, 1175] : [pitch, pitch * 1.5];
            notes.forEach((f, i) => tone(f, 0.42, 0.095, 'sine', i * 0.077));
        }
    };
}
