import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MADE_SETTLED, inParts, orderOf, putMade, settleMade, type Made, type Told } from './composition.ts';
import type { TrainCall } from './trains.ts';

const T = Date.parse('2026-12-14T12:00:00Z'), MIN = 60000;
const told = (texts: string[], o: Partial<Told> = {}): Told => ({ ident: '381', at: 'N', due: T, texts, ...o });
const call = (o: Partial<TrainCall> = {}): TrainCall => ({ id: '381:gps', ident: '381', kind: 'sj', product: 'SJ InterCity', operator: 'SJ', from: '', to: '', dir: 'S', track: '1', ...o });

test('the order of the cars, as Trafikverket writes it (all the ways seen on 13 December 2026)', () => {
  const is = (text: string, want: string) => assert.equal(orderOf([text]), want, text);
  is('Vagnsordning Lok-2-3-4-5-6-7-8-9', 'Lok-2-3-4-5-6-7-8-9');
  is('Vagnsordning 1-3-4-5-6-7', '1-3-4-5-6-7');
  is('Vagnsordning 14-13-12-11-10-8, 7-6-5-4-3-1', '14-13-12-11-10-8-7-6-5-4-3-1');
  is('Vagnsordning Lok,10,11,9,12,13,14,15,216,217,218', 'Lok-10-11-9-12-13-14-15-216-217-218');
  is('Vagnsordning Lok,10,11,Krog,14,15', 'Lok-10-11-Krog-14-15');
  is('Vagnsordning Lok-2-3-4-5[-6]', 'Lok-2-3-4-5');
  is('Vagnsordning Lok-[6-]5-4-3-2', 'Lok-5-4-3-2');
  is('Vagnsordning', '');
  is('Ändrad tågtyp.', '');
  assert.equal(orderOf(['Ändrad tågtyp.', 'Vagnsordning 1-2-3-4.']), '1-2-3-4');
  assert.equal(orderOf([]), '');
  assert.equal(orderOf([`Vagnsordning ${'1-'.repeat(500)}`]), '', 'no train is that long');
});

test('a train in two parts', () => {
  assert.ok(inParts(['Bakre delen går till Växjö.']) && inParts(['x', 'Främre delen går till Karlskrona C.']));
  assert.ok(!inParts(['Långt tåg.', 'Bakre vagn går till Hässleholm.']) && !inParts([]));
});

test('the newest holds until the train can be seen, then what it was', () => {
  const kept = new Map<string, Made>(), order = () => kept.get('381')!.order;
  settleMade(kept, [told(['Vagnsordning Lok-2-3']), told([], { due: T + 50 * MIN, at: 'S' })], T - 60 * MIN);
  assert.equal(order(), 'Lok-2-3');
  settleMade(kept, [told(['Vagnsordning Lok-2-3-4'])], T - 30 * MIN);
  assert.equal(order(), 'Lok-2-3-4');
  // late, and another order: it stands from MADE_SETTLED before it was due, however late it gets
  settleMade(kept, [told(['Vagnsordning Lok-2'], { due: T + 40 * MIN })], T - MADE_SETTLED);
  assert.equal(order(), 'Lok-2-3-4');
  settleMade(kept, [], T + 60 * MIN);
  assert.equal(order(), 'Lok-2-3-4', 'gone from the first board: still known');
  settleMade(kept, [], T + 6 * 60 * MIN);
  assert.equal(kept.size, 0, 'and forgotten before the next day\'s train of that number');
  // nothing was said in time: nothing it stays
  settleMade(kept, [told([])], T);
  settleMade(kept, [told(['Vagnsordning Lok-2'])], T + MIN);
  assert.equal(order(), '');
});

test('what a train gets of it: its order, and an Öresundståg its sets', () => {
  const sets = (dir: string, ...at: string[]) => {
    const kept = new Map<string, Made>(), c = call({ kind: 'oresund', dir });
    settleMade(kept, [told([]), ...at.map((a) => told(['Bakre delen går till Växjö.'], { at: a }))], T);
    putMade([c], kept);
    return c.cars;
  };
  assert.equal(sets('S', 'N', 'here'), 6);
  assert.equal(sets('N', 'S'), 3, 'divided in Hässleholm');
  assert.equal(sets('S', 'N'), 3);
  assert.equal(sets('N', 'N'), undefined, 'told only farther on: not known');
  assert.equal(sets('N'), undefined);
  const kept = new Map<string, Made>(), c = call(), other = call({ ident: '5' });
  settleMade(kept, [told(['Vagnsordning Lok-2-3'])], T);
  putMade([c, other], kept);
  assert.deepEqual([c.order, c.cars, other.order], ['Lok-2-3', undefined, undefined]);
});
