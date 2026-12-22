import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AGAIN_MS, alarm, toldIn, type Told } from './siteAlarm.ts';

const QUARTER = 15 * 60_000;

test('the alarm mails once when an outage begins, every six hours of it, and at once for the next one', () => {
  // well for an hour, down for thirteen, well for one run, down again
  const well = (i: number) => i < 4 || i === 56;
  let told: Told = null;
  const mails: number[] = [];
  for (let i = 0; i < 60; i++) {
    const a = alarm(told, well(i), i * QUARTER);
    told = a.told;
    if (a.tell) mails.push(i);
  }
  const six = AGAIN_MS / QUARTER;
  assert.deepEqual(mails, [4, 4 + six, 4 + 2 * six, 57]);
});

test('the alarm reads what the last run wrote, and takes anything else for nothing', () => {
  assert.equal(toldIn('{"told":1234}\n'), 1234);
  for (const t of ['{"told":null}', '', 'null', '{', '{"told":"x"}']) assert.equal(toldIn(t), null);
});
