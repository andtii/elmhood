import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { busOp, mayCall, QUOTA_DAY, QUOTA_SKANE } from './busQuota.ts';
import { callsTo, mergeQuota, newQuota, spendCall } from './callQuota.ts';
import { swedishDay } from './civil.ts';

const at = (iso: string) => Date.parse(iso);
/** the Swedish date by the runtime's own time zone tables, to check the arithmetic against */
const stockholm = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', year: 'numeric', month: '2-digit', day: '2-digit' });
const byIntl = (t: number) => stockholm.format(new Date(t)).replaceAll('-', '');

describe('the Swedish day', () => {
    it('turns at Swedish midnight, in winter and in summer', () => {
        assert.equal(swedishDay(at('2026-12-14T22:59:59Z')), '20261214');
        assert.equal(swedishDay(at('2026-12-14T23:00:00Z')), '20261215');
        assert.equal(swedishDay(at('2027-06-14T21:59:59Z')), '20270614');
        assert.equal(swedishDay(at('2027-06-14T22:00:00Z')), '20270615');
    });
    it('on the two clock-change days', () => {
        // 28 March 2027: clocks go forward at 01:00 UTC; the day before ends at 23:00 UTC (CET)
        assert.equal(swedishDay(at('2027-03-27T22:59:59Z')), '20270327');
        assert.equal(swedishDay(at('2027-03-27T23:00:00Z')), '20270328');
        // and that day ends at 22:00 UTC (CEST)
        assert.equal(swedishDay(at('2027-03-28T21:59:59Z')), '20270328');
        assert.equal(swedishDay(at('2027-03-28T22:00:00Z')), '20270329');
        // 31 October 2027: clocks go back at 01:00 UTC; the day before ends at 22:00 UTC (CEST)
        assert.equal(swedishDay(at('2027-10-30T21:59:59Z')), '20271030');
        assert.equal(swedishDay(at('2027-10-30T22:00:00Z')), '20271031');
        assert.equal(swedishDay(at('2027-10-31T22:59:59Z')), '20271031');
        assert.equal(swedishDay(at('2027-10-31T23:00:00Z')), '20271101');
    });
    it('agrees with the time zone tables every half hour for years', () => {
        for (let t = at('2025-01-01T00:00:00Z'); t < at('2030-01-01T00:00:00Z'); t += 1800000) assert.equal(swedishDay(t), byIntl(t));
    });
});

describe('the quota', () => {
    const t = at('2026-12-14T08:00:00Z');
    it('stops Skånetrafiken at its share, and then Kronoberg uses the rest', () => {
        const q = newQuota(t);
        let skane = 0, krono = 0;
        while (mayCall(q, 'skane', t)) { spendCall(q, 'skane', t); skane++; }
        assert.equal(skane, QUOTA_SKANE);
        while (mayCall(q, 'krono', t)) { spendCall(q, 'krono', t); krono++; }
        assert.equal(krono, QUOTA_DAY - QUOTA_SKANE);
        assert.equal(mayCall(q, 'skane', t) || mayCall(q, 'krono', t), false);
    });
    it('on a day nobody is near the Skåne towns, Kronoberg may use it all; and then Skånetrafiken none', () => {
        const q = newQuota(t);
        let krono = 0;
        while (mayCall(q, 'krono', t)) { spendCall(q, 'krono', t); krono++; }
        assert.equal(krono, QUOTA_DAY);
        assert.equal(mayCall(q, 'skane', t), false);
    });
    it('starts anew at Swedish midnight, also over a clock change', () => {
        const q = newQuota(at('2027-03-27T12:00:00Z'));
        for (let i = 0; i < QUOTA_DAY; i++) spendCall(q, 'krono', at('2027-03-27T12:00:00Z'));
        assert.equal(mayCall(q, 'krono', at('2027-03-27T22:59:00Z')), false);
        assert.equal(mayCall(q, 'krono', at('2027-03-27T23:00:00Z')), true);
        assert.deepEqual(q, { day: '20270328', calls: [] });
    });
    it('the day\'s counts survive a restart: the larger of each, and only today\'s', () => {
        const q = newQuota(t), saved = (day: string, krono: number, skane: number) => mergeQuota(q, { day, calls: [{ feed: 'krono', n: krono }, { feed: 'skane', n: skane }] }, t), now = () => [callsTo(q, 'krono', t), callsTo(q, 'skane', t)];
        spendCall(q, 'krono', t);
        saved('20261214', 700, 30);
        assert.deepEqual(now(), [700, 30]);
        saved('20261214', 10, 0);
        assert.deepEqual(now(), [700, 30]);
        saved('20261213', 900, 260);
        assert.deepEqual(now(), [700, 30]);
    });
    it('the planes\' calls take nothing of the buses\'', () => {
        const q = newQuota(t);
        for (let i = 0; i < 2000; i++) spendCall(q, 'adsb.lol', t);
        assert.equal(mayCall(q, 'skane', t) && mayCall(q, 'krono', t), true);
    });
    it('an unknown or missing operator is Kronoberg\'s: no third feed', () => {
        assert.equal(busOp('skane'), 'skane');
        for (const x of ['', 'krono', 'ul', 'SKANE', 'skane ']) assert.equal(busOp(x), 'krono');
    });
});
