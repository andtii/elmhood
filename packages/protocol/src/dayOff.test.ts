import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dayOff, easterOf } from './dayOff.ts';

const day = (s: string) => Date.parse(`${s}T00:00:00Z`) / 86_400_000;

test('Easter', () => {
    const at = (y: number) => new Date(Date.UTC(y, 2, 21 + easterOf(y))).toISOString().slice(0, 10);
    assert.deepEqual([2024, 2025, 2026, 2027, 2028, 2038, 2285].map(at), ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2028-04-16', '2038-04-25', '2285-03-22']);
});

test('the weekdays off in 2026 and 2027, and no others', () => {
    const off = (y: number) => {
        const out: string[] = [];
        for (let d = day(`${y}-01-01`); d < day(`${y + 1}-01-01`); d++) if ((d + 3) % 7 < 5 && dayOff(d)) out.push(new Date(d * 86_400_000).toISOString().slice(5, 10));
        return out.join(' ');
    };
    assert.equal(off(2026), '01-01 01-06 04-03 04-06 05-01 05-14 06-19 12-24 12-25 12-31');
    assert.equal(off(2027), '01-01 01-06 03-26 03-29 05-06 06-25 12-24 12-31');
    assert.deepEqual([day('2026-12-19'), day('2026-12-20'), day('2026-12-21')].map(dayOff), [true, true, false]);
});
