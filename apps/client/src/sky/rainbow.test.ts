import { describe, expect, it } from 'vitest';
import { Texture, Vector2, Vector3 } from 'three';
import { bowOf, makeRainbow } from './rainbow.ts';
import { showerNow } from './weather.ts';

const at = (o: Partial<Parameters<typeof bowOf>[0]> = {}, grey = 0) => bowOf({ sun: 15, shower: 0.6, fog: 0, before: 0, ...o }, { grey });

describe('the rainbow', () => {
    it('stands while a shower is about and the sun is out, not without either', () => {
        expect(at()).toBe(1);
        expect(at({ shower: 0 })).toBe(0);
        expect(at({}, 1)).toBe(0);
        expect(at({ fog: 0.6 })).toBe(0);
    });
    it('is never there at night or under a high sun', () => {
        for (const sun of [-20, 0, 42, 56]) expect(at({ sun }), `${sun}`).toBe(0);
    });
    it('never jumps as the sun climbs', () => {
        for (let s = -2; s < 45; s += 0.25) expect(Math.abs(at({ sun: s + 0.25 }) - at({ sun: s }))).toBeLessThan(0.15);
    });
    it('goes a while after the rain has stopped, the same for everybody whenever they came', () => {
        const stopped = (ago: number) => showerNow((m) => (m >= ago ? 0.6 : 0));
        expect(stopped(0)).toBeCloseTo(0.6);
        expect(stopped(4)).toBeLessThan(stopped(2));
        expect(stopped(15)).toBe(0);
    });
    it('stands opposite the sun, as high as it should: 42 degrees less the sun\'s height', () => {
        const b = makeRainbow({ uCloud: { value: 0 }, uGrey: { value: 0 }, uDrift: { value: new Vector2() }, uNoise: { value: new Texture() as never } }), h = 12 * Math.PI / 180;
        b.set(1, new Vector3(Math.cos(h), Math.sin(h), 0));
        const u = (b.mesh.material as unknown as { uniforms: Record<string, { value: Vector3 }> }).uniforms, p = b.mesh.geometry.getAttribute('position');
        let top = -1, west = 0;
        for (let i = 0; i < p.count; i++) {
            const d = u.uAway!.value.clone().multiplyScalar(p.getX(i)).addScaledVector(u.uSide!.value, p.getY(i)).addScaledVector(u.uUp!.value, p.getZ(i));
            expect(d.length()).toBeCloseTo(1, 5);
            if (d.y > top) { top = d.y; west = d.x; }
        }
        expect(Math.asin(top) * 180 / Math.PI).toBeCloseTo(43.2 - 12, 1);
        expect(west).toBeLessThan(-0.8);
        b.set(0, new Vector3(1, 0, 0));
        expect(b.mesh.visible).toBe(false);
        b.dispose();
    });
});
