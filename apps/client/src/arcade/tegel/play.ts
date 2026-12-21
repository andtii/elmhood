import { TEGELKROSS, Tegelkross } from '../games/tegelkross.ts';
import type { Game } from '../games/types.ts';
import { sound } from './effects.ts';
import { KilnView } from './view.ts';

export const definition = () => TEGELKROSS;
export const view = (_game: Game, canvas: HTMLCanvasElement, start: () => void) => new KilnView(canvas, start);

// Only the player's run has sound. The title demo still emits visible debris.
export function begin(game: Game) {
    if (game instanceof Tegelkross) game.onBurst = sound;
}
