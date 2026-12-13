// What Trafikverket says a train is made of (`TrainComposition` of its announcements), read into what the
// models need: its cars in order, and whether an Öresundståg is one set or two. Pure; the Velt server
// compiles it too.
import type { TrainCall } from './trains.ts';

/** "Vagnsordning Lok-2-3-4-5[-6]" → "Lok-2-3-4-5": the train from its front, the loco and the cars by
 *  their numbers. Some write commas; a car in brackets runs on some days only and is left out. '': not said. */
export function orderOf(texts: string[]): string {
  for (const text of texts) {
    if (!text.toLowerCase().startsWith('vagnsordning')) continue;
    const out: string[] = [];
    let word = '', inside = false;
    for (const ch of `${text.slice(12)} `.split('')) {
      if (ch === '[') inside = true;
      if (ch === ']') {
        inside = false;
        continue;
      }
      if (inside) continue;
      if (ch !== '-' && ch !== ',' && ch !== ' ' && ch !== '.') {
        word += ch;
        continue;
      }
      if (word !== '') out.push(word);
      word = '';
    }
    if (out.length > 1 && out.length <= 24) return out.join('-');
  }
  return '';
}

/** Is the train told to be in two parts ("Bakre delen går till Växjö.")? */
export function inParts(texts: string[]): boolean {
  for (const text of texts) {
    const t = text.toLowerCase();
    if (t.startsWith('bakre delen') || t.startsWith('främre delen')) return true;
  }
  return false;
}

/** What one announcement says of a train: where (`at` 'here', or the side of Älmhult that station is on,
 *  'N' or 'S'), and when it is due there. */
export type Told = { ident: string; at: string; due: number; texts: string[] };

/** What is known of a train: `order` as above; `here`, `north`, `south`: where it is told to be in two parts;
 *  `due`: when it is first due at one of the stations asked about; `seen`: when it was last told of. */
export type Made = { order: string; here: boolean; north: boolean; south: boolean; due: number; seen: number };

/** This long before a train is due at the first of those stations its composition stands: from then on
 *  somebody may see it, and a train's length must not change in sight. (One that starts there stands at the
 *  platform 8 minutes before.) */
export const MADE_SETTLED = 10 * 60000;

/** Takes in what is told now. Until MADE_SETTLED the newest holds, then what it was, be it nothing. By the
 *  train's number, as a train known by its GPS has no more; forgotten 3 hours after it was last told of. */
export function settleMade(kept: Map<string, Made>, told: Told[], now: number): void {
  const fresh = new Map<string, Made>();
  for (const t of told) {
    let m = fresh.get(t.ident);
    if (m == null) {
      m = { order: '', here: false, north: false, south: false, due: t.due, seen: now };
      fresh.set(t.ident, m);
    }
    if (t.due < m.due) m.due = t.due;
    const order = orderOf(t.texts);
    if (order !== '' && m.order === '') m.order = order;
    if (inParts(t.texts)) {
      if (t.at === 'here') m.here = true;
      if (t.at === 'N') m.north = true;
      if (t.at === 'S') m.south = true;
    }
  }
  for (const [ident, m] of fresh) {
    const had = kept.get(ident);
    if (had != null && now >= had.due - MADE_SETTLED) {
      had.seen = now;
      continue;
    }
    kept.set(ident, { order: m.order, here: m.here, north: m.north, south: m.south, due: m.due, seen: now });
  }
  const old: string[] = [];
  for (const [ident, m] of kept) {
    if (now - m.seen > 3 * 3600000) old.push(ident);
  }
  for (const ident of old) kept.delete(ident);
}

/** Gives each call what is known of its cars: `order`, and for an Öresundståg `cars` (3 or 6). In two parts
 *  here: two sets. In two parts only at the station before Älmhult: it was divided on the way, one set. */
export function putMade(calls: TrainCall[], kept: Map<string, Made>): void {
  for (const c of calls) {
    const m = kept.get(c.ident);
    if (m == null) continue;
    if (m.order !== '') c.order = m.order;
    if (c.kind !== 'oresund') continue;
    if (m.here) c.cars = 6;
    else if (c.dir === 'N' ? m.south : m.north) c.cars = 3;
  }
}
