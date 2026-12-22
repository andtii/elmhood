import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acos, atan, atanh, cos, cosh, exp, sin, sinh } from './trig.ts';
import { wgs84ToSweref } from './sweref.ts';

test('as good as the engine\'s own', () => {
    const near = (a: number, b: number, what: string, off = 4e-15) => assert.ok(Math.abs(a - b) <= off * Math.max(1, Math.abs(b)), `${what}: ${a}, not ${b}`);
    for (let k = -2000; k <= 2000; k++) {
        const x = k / 200;
        near(sin(x), Math.sin(x), `sin ${x}`); near(cos(x), Math.cos(x), `cos ${x}`);
        near(atan(x), Math.atan(x), `atan ${x}`); near(atan(x * 50), Math.atan(x * 50), `atan ${x * 50}`);
        near(exp(x), Math.exp(x), `exp ${x}`, 2e-14); near(sinh(x), Math.sinh(x), `sinh ${x}`, 2e-14); near(cosh(x), Math.cosh(x), `cosh ${x}`, 2e-14);
        near(acos(k / 2000), Math.acos(k / 2000), `acos ${k / 2000}`);
        near(atanh(k / 4000), Math.atanh(k / 4000), `atanh ${k / 4000}`);
    }
    // a gentle bend: next to no turn
    for (const d of [1e-4, 1e-8, 1e-12]) assert.ok(Math.abs(acos(1 - d) / Math.acos(1 - d) - 1) < 1e-12, `acos 1 - ${d}`);
    assert.equal(acos(1), 0);
});

test('places in Sweden, as before they were worked out so (within a hundredth of a millimetre)', () => {
    // from wgs84ToSweref with Math.sin and the rest, 2026-12-22
    for (const [lat, lon, e, n] of WAS) {
        const [x, y] = wgs84ToSweref(lat!, lon!);
        assert.ok(Math.abs(x - e!) < 1e-5 && Math.abs(y - n!) < 1e-5, `${lat}, ${lon}: ${x - e!}, ${y - n!}`);
    }
});
const WAS = [
    [56.5519, 14.1378, 446996.0765539084, 6267840.091761093],
    [56.516, 14.094, 444250.835738147, 6263879.0363958655],
    [56.72, 14.3, 457158.0655823032, 6286437.121431601],
    [55.4, 13.3, 392343.6104077771, 6140619.293766568],
    [59.33, 18.06, 674079.2565767257, 6580798.387248428],
    [67.85, 20.22, 719415.397937716, 7535406.437246369],
    [58.9, 11.2, 281123.41821437865, 6535135.527158931],
];
