import { show } from './fireworks.ts';
import { expect, test } from 'vitest';
import { SphereGeometry } from 'three';
import { coarse } from './coarse.ts';
import { Pace } from './pace.ts';

test('a coarse copy has few triangles, the same size, and faces out', () => {
    const g = new SphereGeometry(2, 60, 40), c = coarse(g, 0.25), n = c.index!.count / 3, p = c.getAttribute('position'), N = c.getAttribute('normal');
    expect(n).toBeGreaterThan(60); expect(n).toBeLessThan(g.index!.count / 3 / 8); expect(c.boundingSphere!.radius).toBeGreaterThan(1.75);
    let out = 0; for (let i = 0; i < p.count; i++) if (p.getX(i) * N.getX(i) + p.getY(i) * N.getY(i) + p.getZ(i) * N.getZ(i) > 0) out++;
    expect(out).toBe(p.count);
});

/** A machine that needs `full` ms for a whole picture, `own` of them whatever its size, on a 60 Hz screen. */
function play(p: Pace, seconds: number, full: number, own: number, gpu: boolean) {
    let steps = 0, sum = 0, n = 0;
    for (let t = 0; t < seconds * 1000;) { const need = own + (full - own) * p.scale ** 2, ms = Math.max(16.7, need); if (p.tell(ms, gpu ? need : 0)) steps++; t += ms; if (t > seconds * 500) { sum += ms; n++; } }
    return { steps, mean: sum / n };
}
for (const gpu of [true, false]) test(`the picture's size finds its level ${gpu ? 'by the graphics card' : 'in Safari, which tells nothing'}`, () => {
    const quick = new Pace(); play(quick, 60, 12, 3, gpu); expect(quick.scale).toBe(1);
    const slow = new Pace(), s = play(slow, 90, 24, 4, gpu); expect(slow.scale).toBeLessThan(0.9); expect(slow.scale).toBeGreaterThan(0.6); expect(s.mean).toBeLessThan(19.6);
    // out of the heavy woods it is whole again
    play(slow, 120, 11, 3, gpu); expect(slow.scale).toBe(1);
    // and when it isn't the picture that is slow, it isn't made small for nothing
    const cpu = new Pace(); play(cpu, 60, 25, 24.5, false); expect(cpu.scale).toBeGreaterThan(0.9);
});
test('a finish sends its rockets up ahead of who comes through, on both sides, no further than there is room', () => {
    const l = show(14, { x: 100, z: 2000, yaw: Math.PI / 2 }, 20, 98, () => 5);
    expect(l.length).toBe(14); expect(l[0]!.after).toBe(0); expect(l.some((r) => r.z > 2000) && l.some((r) => r.z < 2000)).toBe(true);
    for (const r of l) { expect(r.x).toBeGreaterThan(165); expect(r.x).toBeLessThanOrEqual(198.001); expect(r.y).toBe(5); }
});
