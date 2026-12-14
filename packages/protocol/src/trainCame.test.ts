import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAME_TOLD, settleCame, type CameKept } from './trainCame.ts';
import { settleGo, type GoKept } from './trainGo.ts';
import { settleTurns, type TurnKept } from './trainTurn.ts';
import { arrives, type TrainCall } from './trains.ts';

// Pågatåg 11914 on 14 December 2026, due at 15:05 on track 3, where it turns and leaves as 11921 at 15:16
const at = (hms: string) => Date.parse(`2026-12-14T${hms}+01:00`);
const base = { kind: 'pagatag', product: 'Pågatåg', operator: '', from: '', to: '', track: '3' } as const;
const IN = (o: Partial<TrainCall> = {}): TrainCall => ({ ...base, id: 'in', ident: '11914', dir: 'N', arr: at('15:05:00'), ...o });
const OUT = (): TrainCall => ({ ...base, id: 'out', ident: '11921', dir: 'S', dep: at('15:16:00') });
/** The server, asked at each moment. */
const server = () => {
  const came = new Map<string, CameKept>(), go = new Map<string, GoKept>(), turns = new Map<string, TurnKept>();
  return (now: number, o: Partial<TrainCall> = {}, watched = true) => {
    const l = [IN(o), OUT()];
    settleCame(l, came, now, watched); settleGo(l, go, now); settleTurns(l, turns, now);
    return l[0]!;
  };
};

test('a train that came in stays in, whatever is reported after', () => {
  const ask = server(), gps = { arrEst: at('15:08:00'), arrGps: at('15:08:15') };
  ask(at('15:00:00'), gps);
  const stands = ask(at('15:08:20'), gps);
  assert.equal(arrives(stands), at('15:08:15'));
  // it was held at a signal: reported at 15:11, more than two minutes from what its GPS had said
  const told = ask(at('15:10:36'), { ...gps, arrEst: at('15:09:00'), arrAct: at('15:11:00') });
  assert.equal(arrives(told), at('15:08:15'));
  assert.equal(told.turns, stands.turns, 'nor does the change of number wait for it');
  assert.equal(told.arrAct, at('15:11:00'), 'the boards have the report');
});

test('until it is nearly here it follows what is known', () => {
  const ask = server();
  assert.equal(arrives(ask(at('14:50:00'))), at('15:05:00'));
  assert.equal(arrives(ask(at('15:03:00'), { arrGps: at('15:08:15') })), at('15:08:15'));
  const t = at('15:08:15') - CAME_TOLD;
  assert.equal(ask(t - 1000, { arrGps: at('15:08:15') }).came, undefined);
  assert.equal(arrives(ask(t - 500, { arrEst: at('15:09:30') })), at('15:09:30'));
  assert.equal(arrives(ask(at('15:08:15'), { arrEst: at('15:09:30') })), at('15:09:30'));
  assert.equal(arrives(ask(at('15:08:20'), { arrEst: at('15:12:00') })), at('15:09:30'));
});

test('what nobody saw is not settled, nor what a server that has just started finds there', () => {
  const ask = server();
  ask(at('14:50:00'), {}, false);
  assert.equal(ask(at('15:06:00'), {}, false).came, undefined);
  assert.equal(arrives(ask(at('15:07:00'), { arrEst: at('15:12:00') }, true)), at('15:12:00'));
  const fresh = server();
  assert.equal(fresh(at('15:06:00')).came, undefined);
  assert.equal(arrives(fresh(at('15:07:00'), { arrAct: at('15:06:00') })), at('15:06:00'));
});

test('one that starts here, passes or is cancelled in time is not settled', () => {
  const l = [OUT(), IN({ id: 'p', pass: true }), IN({ id: 'c', canceled: true })], kept = new Map<string, CameKept>();
  for (const now of [at('14:50:00'), at('15:10:00')]) { settleCame(l, kept, now, true); assert.deepEqual(l.map((c) => c.came), [undefined, undefined, undefined]); }
});
