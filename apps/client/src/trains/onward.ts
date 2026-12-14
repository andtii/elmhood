// Why nobody can come along with a train that stands here, in words, for who stands at its open door. Pure.
import { LINE_STATIONS, type TrainCall } from '@elmhood/protocol';
import { canBoard, type RideStop } from './ride.ts';

/** Does the train end here? (It may go back as another one: turnsBack.) */
export const endsHere = (c: TrainCall, here: string): boolean => here === 'Älmhult' && c.dep == null;

/** What somebody in a train that takes them no farther is told: as they come in or it stops (`stay`), and shortly before they are put off. */
export function getOffNote(c: TrainCall, here: string, when: 'stay' | 'told', looking: boolean): string {
    if (endsHere(c, here)) return when === 'told' ? `Tåget slutar i ${here} – dags att kliva av` : `Tåget slutar i ${here} – här kliver du av`;
    if (when === 'told') return 'Dörrarna stängs snart – dags att kliva av';
    return looking ? 'Du kan titta in, men kliva av innan tåget går' : `${here} – här kliver du av innan tåget går vidare`;
}

/**
 * '' when one can ride on to a stop in `list` (rideStops) after `here`. Else which of the line's towns
 * beyond `here` it runs through. (Where it stops after them isn't known: the boards end there.)
 */
export function onwardNote(c: TrainCall, list: RideStop[], here: string): string {
    if (canBoard(list, here)) return '';
    if (endsHere(c, here)) return `Tåget slutar i ${here}`;
    const at = LINE_STATIONS.find((s) => s.name === here)?.s ?? 0, way = c.dir === 'N' ? 1 : -1;
    const past = LINE_STATIONS.filter((s) => (s.s - at) * way > 0).sort((a, b) => (a.s - b.s) * way).map((s) => s.name);
    // (where it goes is on its sign: the line must fit a phone)
    return past.length ? `Tåget stannar inte i ${past.join(' eller ')}` : 'Tåget går ut ur spelets karta';
}
