// The wheel tracks on a gravel road (wheelTracks.ts).
import { describe, expect, it } from 'vitest';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { SurfaceBuilder } from './builder.ts';
import { wheelTracks } from './wheelTracks.ts';

/** Ground with a fold every 5 m. */
const g = { step: 5, n: 21, origin: [0, 0] as XZ, heights: Array.from({ length: 441 }, (_, i) => 10 + ((i * 7) % 11) * 0.06) } as GenTile['terrain'][0];
const lay = (width: number, pts: XZ[] = [[10, 50], [90, 50]], ok: (p: XZ) => boolean = () => true, on?: (p: XZ) => boolean) => { const b = new SurfaceBuilder(); wheelTracks(b, g, 'r', pts, width, 0.064, ok, on); return b; };
const corners = (b: SurfaceBuilder) => Array.from({ length: b.vertices }, (_, i) => ({ x: b.pos[i * 3]!, y: b.pos[i * 3 + 1]!, z: b.pos[i * 3 + 2]!, r: b.col[i * 3]!, g: b.col[i * 3 + 1]!, b: b.col[i * 3 + 2]! }));
/** What lies `o` metres from the road's middle, half way along it. */
const at = (b: SurfaceBuilder, o: number) => corners(b).filter((v) => Math.abs(Math.abs(v.z - 50) - o) < 0.02 && v.x > 20 && v.x < 80);

describe('wheel tracks', () => {
    it('are pale beside the middle, with grass between them on a narrow road and none on a wide one', () => {
        const green = (l: { r: number; g: number }[]) => l.length > 0 && l.every((v) => v.g > v.r), light = (l: { r: number }[]) => Math.min(...l.map((v) => v.r));
        const narrow = lay(3.5), wide = lay(6.5);
        expect(green(at(narrow, 0))).toBe(true);
        expect(green(at(wide, 0))).toBe(false);
        for (const [b, o] of [[narrow, 0.62], [wide, 0.76]] as const) expect(light(at(b, o))).toBeGreaterThan(light(at(b, 0)));
    });
    it('lie on the ground at every fold, and in the road', () => {
        for (const v of corners(lay(3.5, [[10, 20], [40, 60], [90, 70]]))) expect(v.y - sampleGrid(g, v.x, v.z)).toBeCloseTo(0.064, 5);
        for (const v of corners(lay(3.5))) expect(Math.abs(v.z - 50)).toBeLessThan(1.8);
    });
    it('are not laid where something else goes, on a path, or in a short piece between two junctions', () => {
        expect(corners(lay(3.5, undefined, ([x]) => x < 40 || x > 60)).some((v) => v.x > 40.5 && v.x < 59.5)).toBe(false);
        expect(lay(2).triangles).toBe(0);
        expect(lay(3.5, undefined, ([x]) => x > 48 && x < 52).triangles).toBe(0);
    });
    it('fade into the gravel at an end, but not where the road goes on', () => {
        const mid = (b: SurfaceBuilder) => corners(b).filter((v) => v.x < 10.01 && Math.abs(v.z - 50) < 0.02);
        expect(mid(lay(3.5)).every((v) => v.r > v.g)).toBe(true);
        expect(mid(lay(3.5, undefined, undefined, ([x]) => x < 11)).every((v) => v.g > v.r)).toBe(true);
    });
});
