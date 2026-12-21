import { SPARVAXEL } from '../games/sparvaxel.ts';
import type { FullScreen } from '../games/cabinets.ts';
import { RailView } from './view.ts';

export const definition = () => SPARVAXEL;
export const view: FullScreen['view'] = (_, canvas, tap) => new RailView(canvas, tap);
// The view derives sound cues from the same frames for hosts and guests.
export function begin() {}
