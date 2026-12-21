import { DART } from '../games/dart.ts';
import type { FullScreen } from '../games/cabinets.ts';
import { DartView } from './view.ts';

export const definition = () => DART;
export const view: FullScreen['view'] = (_, canvas, start) => new DartView(canvas, start);
// Keep the host in the lobby until they have chosen the rules and players have joined.
export function begin() {}
