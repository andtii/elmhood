// Why nobody can come along with a train that stands here, in words, for who stands at its open door. Pure.
import { LINE_STATIONS, type TrainCall } from '@elmhood/protocol';
import { canBoard, type RideStop } from './ride.ts';

/**
 * '' when one can ride on to a stop in `list` (rideStops) after `here`. Else which of the line's towns
 * beyond `here` it runs through. (Where it stops after them isn't known: the boards end there.)
 */
export function onwardNote(c: TrainCall, list: RideStop[], here: string): string {
    if (canBoard(list, here)) return '';
    if (here === 'Älmhult' && c.dep == null) return `Tåget slutar i ${here}`;
    const at = LINE_STATIONS.find((s) => s.name === here)?.s ?? 0, way = c.dir === 'N' ? 1 : -1;
    const past = LINE_STATIONS.filter((s) => (s.s - at) * way > 0).sort((a, b) => (a.s - b.s) * way).map((s) => s.name);
    const to = c.to ? `Tåget mot ${c.to}` : 'Tåget';
    return past.length ? `${to} stannar inte i ${past.join(' eller ')}` : `${to} går ut ur spelets karta`;
}
