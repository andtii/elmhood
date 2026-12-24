// The light out of lit windows: the same windows lit for the two shaders that draw them and for the lamps' map.
import './paintsNothing.ts';
import { describe, expect, it } from 'vitest';
import { resolve } from 'node:path';
import { ShaderLib, type Material } from 'three';
import { MeshBuilder, WINDOWS_GLSL, addBuilding, createBuildingMaterial, groundWindows, litFrom, meanwhile, roomLight, there, windowNumber } from '@elmhood/town-kit';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { LAMP_Y0, lampTexture } from '../sky/worldShading.ts';
import { addLamps, lampAt, overlay, removeLamps, splat, updateLamps, windowLamps } from '../sky/lamps.ts';
import { siteOf } from './site.ts';
import { sampleGrid } from './terrain.ts';

/** What a graphics program answered (WebGL 2, WINDOWS_GLSL as it is): bay, storey, the wall's number, the house's; fThere, fNumber, fLitFrom, fRoomLight. */
const ASKED = [
    [0, 0, 0, 0.13, 0, 0.7388, 0.5394, 0.2903], [11, 1, 0.2279323, 0.1580232, 0.6942, 0.9836, 0.3941, 0.4031], [19, 3, 0.6017629, 0.9214136, 0.2455, 0.1393, 0.2734, 0.0321],
    [19, 3, 0.4608817, 0.3701528, 0.8171, 0.6758, 0.6765, 0.7411], [2, 1, 0.0282039, 0.3481576, 0.136, 0.1486, 0.2696, 0.6486], [8, 3, 0.5955261, 0.3261624, 0.434, 0.4401, 0.1229, 0.7646],
];
const windowsOf = (id: string) => {
    const { t } = loadedTile(resolve(process.cwd(), '../..'), id)!, site = siteOf(t), m = new MeshBuilder();
    for (const b of t.buildings) addBuilding(m, b, { ...site.door(b) });
    const w = groundWindows(m, (x, z) => sampleGrid(t.terrain[0]!, x, z));
    return { t, w: Array.from({ length: w.length / 6 }, (_, i) => w.slice(6 * i, 6 * i + 6)) };
};

describe('which windows are lit', () => {
    it('is reckoned here as a graphics card does it', () => {
        for (const [bay, storey, edge, seed, ...want] of ASKED as [number, number, number, number, ...number[]][]) {
            const e = Math.fround(edge), s = Math.fround(seed), n = windowNumber(bay, storey, e, s);
            [there(bay, storey, e), n, litFrom(n, s), roomLight(n, s)].forEach((v, k) => expect(v, `${bay}, ${storey}: ${k}`).toBeCloseTo(want[k]!, 2));
        }
    });
    it('both shaders of the houses ask by the same lines, and no other way', () => {
        const text = (m: Material) => { const s = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader }; m.onBeforeCompile(s as never, null as never); return s.fragmentShader; };
        const long = createBuildingMaterial();
        for (const f of [text(long), text(meanwhile(long)!)]) {
            expect(f.split(WINDOWS_GLSL).length).toBe(2);
            const rest = f.replace(WINDOWS_GLSL, '');
            for (const ask of ['fThere(bi, ', 'fNumber(bi, lvl, edgeSeed, seed)', 'fLitFrom(']) expect(rest.split(ask).length, ask).toBe(2);
            expect(rest).not.toMatch(/fSteady\(|57\.31|edgeSeed \* 7\.0/);
        }
    });
    it('the ground floors\' are found on their walls, as many lit as the hour says', () => {
        const { t, w } = windowsOf('-7_-5');
        expect(w.length).toBeGreaterThan(200);
        for (const [x, y, z, nx, nz] of w as [number, number, number, number, number][]) {
            const over = y - sampleGrid(t.terrain[0]!, x + nx, z + nz);
            expect(over).toBeGreaterThan(0); expect(over).toBeLessThan(2.7);
            expect(Math.hypot(nx, nz)).toBeCloseTo(1);
        }
        const places = new Set(w.map(([x, y, z]) => `${x!.toFixed(1)} ${y!.toFixed(1)} ${z!.toFixed(1)}`));
        expect(places.size).toBe(w.length);      // (each once)
        for (const share of [0.1, 0.4, 0.68]) expect(w.filter((q) => q[5]! < share).length / w.length).toBeCloseTo(share, 0.8);
    });
    it('their light falls on the ground outside, and none on the wall they are in', () => {
        const map = new Float32Array(16 * 16 * 4), m = 0.5;
        // a window in a wall along z = 4, facing +z
        splat(windowLamps([4, LAMP_Y0 + 1.5, 4, 0, 1, 0.3]), 0, 0, map, 16, m);
        const at = (x: number, z: number) => { const o = (Math.floor(z / m) * 16 + Math.floor(x / m)) * 4; return { v: map[o]!, dz: map[o + 3]! / (map[o]! || 1) }; };
        expect(at(4, 5.2).v).toBeGreaterThan(0.2);
        expect(at(4, 7.9).v).toBeLessThan(0.05);
        // (the way to it from the wall's outside is into the wall: worldShading.ts gives what faces away a quarter)
        expect(at(4, 4.1).dz).toBeLessThan(0);
    });
    it('leaves a street lamp\'s light on the wall above them where it was, and is itself where no other shines', () => {
        const m = 1.25, n = 32, lamp = { x: 20, y: LAMP_Y0 + 8, z: 26, r: 15, k: 1 }, map = () => new Float32Array(n * n * 4);
        const alone = map(), both = map(), faint = map(), dark = map();
        splat([lamp], 0, 0, alone, n, m); both.set(alone);
        splat(windowLamps([20, LAMP_Y0 + 1.5, 20, 0, 1, 0.3]), 0, 0, faint, n, m);
        overlay(faint, both); overlay(faint, dark);
        const height = (q: Float32Array, o: number) => q[o + 1]! / q[o]!;
        let met = 0;
        for (let o = 0; o < both.length; o += 4) {
            if (!faint[o]) { expect(both[o]).toBe(alone[o]); continue; }
            expect(dark[o]).toBeCloseTo(faint[o]!); expect(dark[o + 1]).toBeCloseTo(faint[o + 1]!);
            expect(both[o]!).toBeGreaterThanOrEqual(alone[o]!); expect(both[o]!).toBeLessThan(alone[o]! + faint[o]! + 1e-6);
            if (alone[o]! > 0.06) { met++; expect(height(both, o)).toBeCloseTo(height(alone, o), 3); expect(both[o + 3]! / both[o]!).toBeCloseTo(alone[o + 3]! / alone[o]!, 3); }
        }
        expect(met).toBeGreaterThan(5);
    });
    it('goes out with them, and the map is made a half a frame when one only walks on', () => {
        const at = () => lampAt(4, 5.2), shown = () => lampTexture.version;
        addLamps('test', windowLamps([4, LAMP_Y0 + 1.5, 4, 0, 1, 0.3]));
        let v = shown();
        updateLamps(0, 0, 1, 0, 0.6); expect(at()).toBeGreaterThan(0.15); expect(shown()).toBe(v + 1);     // the first: at once
        updateLamps(0, 0, 1, 0, 0.2); expect(at()).toBe(0); expect(shown()).toBe(v + 1);
        updateLamps(0, 0, 1, 0, 0.2); expect(shown()).toBe(v + 2);
        updateLamps(0, 0, 1, 0, 0.2); expect(shown()).toBe(v + 2);
        v = shown();
        updateLamps(900, 0, 1, 0, 0.2); expect(shown()).toBe(v + 1);       // after a jump: at once
        removeLamps('test');
    });
});
