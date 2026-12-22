import type { FullScreen } from '../games/cabinets.ts';
import { LUFTPUCK } from '../games/luftpuck.ts';
import { RinkView } from './view.ts';

export const definition = () => LUFTPUCK;
export const view: FullScreen['view'] = (_game, canvas, start, controls) => new RinkView(canvas, start, controls);
// Sound follows frame events so the guest hears the same contacts as the host.
export function begin() {}
