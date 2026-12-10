// What stands about in tile +1_+1, by place: built once, at world coordinates. `solid` can't be
// walked through; `soft` can (shrubs, boards); `summer` is out from May to September.
import { Color } from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { SignSheet } from './kit.ts';
import { buildYards } from './yards.ts';
import { Spot, aBoard, cafeTable, graniteWall, parasol, picnicTable, schoolgirl, shrub, terraceRail, type HeightAt } from './furniture.ts';

type P = readonly [number, number];
const HEDGE = new Color('#5f6b35'), BLACK = new Color('#232527'), LIGHT = new Color('#d5d6d3'), RED = new Color('#a23a30'), CREAM = new Color('#e8dcc0');

export function buildProps(heightAt: HeightAt) {
    const solid = new MeshBuilder(), soft = new MeshBuilder(), summer = new MeshBuilder(), signs = new SignSheet();
    const at = (m: MeshBuilder, [x, z]: P, dx = 1, dz = 0) => new Spot(m, heightAt, x, z, dx, dz);

    // ---- the library's lawn ----
    schoolgirl(at(solid, [309.0, -463.8], 0.9, 0.45));
    picnicTable(at(solid, [298.2, -464.2], 0.97, 0.25));
    picnicTable(at(solid, [314.6, -471.2], 0.3, 1));
    picnicTable(at(solid, [312.3, -478.6], 0.9, -0.4));
    // the sand pit's timber edge
    const sand: P[] = [[303.4, -459.36], [301.49, -451.7], [297.77, -452.62], [299.68, -460.29]];
    sand.forEach(([x, z], i) => { const [a, b] = sand[(i + 1) % 4], k = at(soft, [x, z], a - x, b - z); k.box(0, Math.hypot(a - x, b - z), -0.09, 0.09, -0.1, 0.18, new Color('#8a6f52')); });
    // the granite wall towards Skolgatan, clipped shrubs behind it
    for (const wall of [[[321.3, -482.2], [319.6, -474.2], [317.9, -467.3]], [[317.6, -459.6], [314.6, -449.6], [311.3, -440.2]]] as P[][]) {
        graniteWall(solid, heightAt, wall, 0.7);
        for (let i = 0; i + 1 < wall.length; i++) {
            const [a, b] = [wall[i], wall[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
            for (let d = 0.8; d < L - 0.4; d += 1.25) shrub(at(soft, [a[0] + ((b[0] - a[0]) * d) / L - 1.15, a[1] + ((b[1] - a[1]) * d) / L]), 0.52 + 0.14 * ((d * 3.7) % 1), HEDGE.clone().multiplyScalar(0.85 + 0.3 * ((d * 1.9) % 1)));
        }
    }
    {
        // the board at the gate
        const k = at(solid, [316.5, -465.7], 1, 0.35);
        for (const t of [-0.55, 0.55]) k.box(-0.05, 0.05, t - 0.05, t + 0.05, 0, 1.7, BLACK);
        k.box(-0.04, 0.04, -0.55, 0.55, 1.0, 1.7, BLACK);
        signs.add(k.p(0.06, 0.5, 1.4), k.p(0.06, -0.5, 1.4), 0.2, { text: 'Kulturhuset Blohmé', fg: '#efe9da', font: 'Georgia, serif' });
        signs.add(k.p(0.06, 0.5, 1.1), k.p(0.06, -0.5, 1.1), 0.2, { text: 'Bibliotek', fg: '#efe9da', font: 'Georgia, serif' });
    }

    // ---- Norra Esplanaden 14: a metres along the shops from the north corner, out from the wall ----
    const esp = (a: number, out: number): P => [295.06 - 0.3536 * a - 0.9354 * out, -320.79 + 0.9354 * a - 0.3536 * out];
    const terrace = (a0: number, a1: number, o0: number, o1: number, rail: Color) =>
        terraceRail(summer, heightAt, [esp(a0, o0), esp(a0, o1), esp(a1, o1), esp(a1, o0)], rail);
    terrace(5.6, 12.2, 5.2, 7.6, LIGHT);          // Krikor's
    for (const a of [7.2, 10.6]) { cafeTable(at(summer, esp(a, 6.4), -0.35, 0.94)); }
    terrace(22.5, 31, 5.2, 7.6, BLACK);           // Two Guys
    for (const a of [24, 26.2, 29.6]) cafeTable(at(summer, esp(a, 6.4), -0.35, 0.94), BLACK, true);
    parasol(at(summer, esp(24, 6.4)), CREAM);
    parasol(at(summer, esp(29.6, 6.4)), CREAM);
    aBoard(at(soft, esp(11.6, 1.0), -0.35, 0.94), RED);
    aBoard(at(soft, esp(16.4, 1.0), -0.35, 0.94), LIGHT);
    // ---- Göinge Bil's sign by Danska vägen ----
    {
        const k = at(solid, [403, -455.4], -0.4, -0.9);
        k.box(-0.15, 0.15, -0.75, 0.75, -0.3, 5.6, new Color('#2a55a0'));
        for (const e of [1, -1]) {
            signs.add(k.p(e * 0.17, e * 0.7, 4.9), k.p(e * 0.17, -e * 0.7, 4.9), 0.4, { text: 'VOLVO', fg: '#eef1f4', weight: '700' });
            signs.add(k.p(e * 0.17, e * 0.7, 3.4), k.p(e * 0.17, -e * 0.7, 3.4), 0.34, { text: 'RENAULT', fg: '#f4d33a', weight: '700' });
            signs.add(k.p(e * 0.17, e * 0.7, 2.0), k.p(e * 0.17, -e * 0.7, 2.0), 0.3, { text: 'GÖINGE BIL', fg: '#ffffff', weight: '600' });
        }
    }

    buildYards(solid, soft, summer, heightAt);
    return { solid, soft, summer, signs };
}
