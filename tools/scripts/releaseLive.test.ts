// After a release: a path that is answered without real data is warned about.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { liveLine } from './releaseLive.ts';

test('the real trains and buses are ok', () => {
  for (const path of ['/trains', '/buses']) {
    const l = liveLine(path, '{"source":"live","note":"x","trains":[]}');
    assert.equal(l.line, `${path}: ok (live)`);
    assert.equal(l.warning, undefined);
  }
});

test('made-up trains and buses by the timetable are warned about, with the reason', () => {
  const t = liveLine('/trains', JSON.stringify({ source: 'sample', note: 'sample timetable: Trafikverket failed (Trafikverket 200: "x")' }));
  assert.equal(t.routed, true);
  assert.match(t.warning ?? '', /NOT the real ones \(sample: sample timetable: Trafikverket failed/);
  const b = liveLine('/buses', '{"source":"timetable","note":"timetable only: Trafiklab failed (HTTP 500)"}');
  assert.equal(b.routed, true);
  assert.match(b.warning ?? '', /timetable alone .*HTTP 500/);
  assert.ok(!t.starting && !b.starting);
});

test('a server that has just started is asked again', () => {
  assert.equal(liveLine('/trains', '{"source":"loading","note":"asking Trafikverket"}').starting, true);
  assert.ok(liveLine('/trains', '{"source":"loading"}').warning);
  const b = liveLine('/buses', '{"source":"timetable","note":"starting"}');
  assert.equal(b.starting, true);
  assert.equal(b.warning, undefined);
});

test('planes: a feed that has given nothing for half an hour is warned about, never an empty sky or an idle server', () => {
  const l = (o: object) => liveLine('/planes', JSON.stringify({ planes: [], now: 10_000_000, ...o }));
  for (const o of [{ source: 'none', since: 0, note: 'starting' }, { source: 'live', since: 0 }, { source: 'live' }]) assert.deepEqual(l(o), { routed: true, line: '/planes: ok' });
  const soon = l({ source: 'refused', since: 10_000_000 - 20 * 60_000, note: 'adsb.lol says we have asked enough: again in 816 min' });
  assert.match(soon.line, /no planes for 20 min \(refused: adsb\.lol says/);
  assert.equal(soon.warning, undefined);
  const late = l({ source: 'spent', since: 10_000_000 - 31 * 60_000, note: 'used up' });
  assert.match(late.warning ?? '', /for 31 minutes \(spent: used up\)/);
  assert.ok(late.routed && !late.starting);
});

test('what the game server did not answer', () => {
  for (const body of ['<!doctype html><html>', ' <!DOCTYPE html>', 'error: HTTP 502']) assert.equal(liveLine('/trains', body).routed, false);
  assert.ok(liveLine('/trains', 'hm').warning);
  assert.equal(liveLine('/planes', '{"source":"none"}').line, '/planes: ok');
});
