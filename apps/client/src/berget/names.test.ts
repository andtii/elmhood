import { expect, test } from 'vitest';
import { apart, newName, type Name } from './names.ts';

const at = (id: number, x: number, y: number, d: number, w = 60): Name => Object.assign(newName(id), { x, y, d, w, h: 20 });
const lie = (a: Name, b: Name) => !a.out && !b.out && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - a.up - (b.y - b.up)) < 20;
const clear = (l: Name[]) => l.every((a, i) => l.slice(i + 1).every((b) => !lie(a, b)));

test('names in a row stand over each other, the nearest lowest; one by itself stays', () => {
    const l = [at(3, 104, 205, 30), at(1, 100, 200, 10), at(2, 98, 203, 20), at(4, 400, 200, 40)]; apart(l, 0.016);
    expect(clear(l)).toBe(true); expect(l.map((n) => n.id)).toEqual([1, 2, 3, 4]); expect(l[0]!.up).toBe(0); expect(l[3]!.up).toBe(0);
    expect(l[1]!.y - l[1]!.up).toBeGreaterThan(l[2]!.y - l[2]!.up);
});
test('riders who weave past each other: the names stay readable, without a leap', () => {
    const l = [0, 1, 2, 3, 4].map((i) => at(i, 0, 0, 0)); let step = 0, bad = 0, n = 0; const was = new Map<number, number>();
    for (let t = 0; t < 60; t += 1 / 60, n++) {
        for (const k of l) { k.x = 300 + 45 * Math.sin(t / 2.3 + k.id * 1.7); k.y = 300 + 14 * Math.sin(t / 1.7 + k.id); k.d = 10 + k.id * 7 + 4 * Math.sin(t / 3 + k.id * 2); }
        apart(l, 1 / 60); if (!clear(l)) bad++; for (const k of l) { if (was.has(k.id)) step = Math.max(step, Math.abs(k.up - was.get(k.id)!)); was.set(k.id, k.up); }
    }
    expect(bad / n, `${bad / n} ${step}`).toBeLessThan(0.2); expect(step).toBeLessThan(8);
});
test('two side by side, or just at the edge of each other, do not change places to and fro', () => {
    const a = at(1, 100, 200, 20), b = at(2, 130, 200, 20.5), l = [a, b]; const seen = new Set<string>(), high = new Set<boolean>();
    for (let i = 0; i < 300; i++) { a.d = 20 + Math.sin(i) * 0.8; b.x = 168 + Math.sin(i * 0.7) * 5; apart(l, 0.016); if (i > 60) { seen.add(l.map((n) => n.id).join()); high.add(b.up > 15); } }
    expect(seen.size).toBe(1); expect(high.size).toBe(1);
});
test('where there is no room left, the farthest go, and nobody is lifted off the page', () => {
    const l = Array.from({ length: 8 }, (_, i) => at(i, 100, 90, 10 + i * 5)); apart(l, 0.016);
    expect(l.filter((n) => !n.out).map((n) => n.id)).toEqual([0, 1, 2]); for (const n of l) if (!n.out) expect(n.y - n.up - n.h).toBeGreaterThanOrEqual(8);
});
