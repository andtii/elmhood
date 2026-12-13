// How many sets (units coupled together) a train runs with. `cars` in the timetable says it when it
// is known. Mostly it isn't: nobody publishes it for an Öresundståg on an ordinary day, so then it is
// the list below, and else A GUESS, by the hour and weekday the train is due in Älmhult. Everybody
// gets the same answer, and it stays the same however late the train is.
import { townTime, type TrainCall } from '@elmhood/protocol';

/** Trains somebody has seen: number, weekdays (0 Monday … 6 Sunday), sets. This beats the guess: correct it here. */
export const KNOWN: { ident: string; days: number[]; sets: 1 | 2 }[] = [];

/** Two sets in the weekday rush and when people travel home on Fridays and Sundays (a guess). `day`: 0 Monday. */
export function guessSets(day: number, hour: number): 1 | 2 {
    const weekday = day <= 4;
    if (weekday && ((hour >= 6 && hour < 9) || (hour >= 15 && hour < 18))) return 2;
    if ((day === 4 && hour >= 13 && hour < 20) || (day === 6 && hour >= 14 && hour < 20)) return 2;
    return 1;
}

export function setsOf(c: TrainCall, known = KNOWN): 1 | 2 {
    if (c.cars != null) return c.cars >= 6 ? 2 : 1;
    if (c.kind !== 'oresund') return 1;
    const due = c.arr ?? c.dep;       // (the advertised time: an estimate moves, and the train's length must not)
    if (due == null) return 1;
    const t = townTime(due);
    return known.find((k) => k.ident === c.ident && k.days.includes(t.day))?.sets ?? guessSets(t.day, t.min / 60);
}
