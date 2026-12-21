// The only entry point from a town session to a playable pinball table.
import { FLIPPERS, Flipper } from '../games/flipper.ts';
import { pinballSound } from '../pinballSound.ts';
import { PinballView } from './view.ts';
import type { Game } from '../games/types.ts';

export const definition = (id: string) => FLIPPERS.find(d => d.id === id)!;
export function begin(game: Game) {
    if (game instanceof Flipper) game.onHit = pinballSound;
}
export function view(game: Game, canvas: HTMLCanvasElement, start: () => void) {
    if (!(game instanceof Flipper)) throw new Error('Expected a pinball table');
    return new PinballView(game, canvas, start);
}
