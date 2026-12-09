// Street furniture for tile +0_+0, drawn by tile.tsx (flagpoles here, the other pieces in
// furniture.ts): plain geometry built once, at world
// coordinates, with the ground from heightAt.
import { Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import { aBoard, bistroSet, planter } from './furniture.ts';

type HeightAt = (x: number, z: number) => number;

const POLE = new Color('#e8e8e6');
const BLUE = new Color('#1f5aa6'), YELLOW = new Color('#f2c230'), WHITE = new Color('#f4f4f2');

/** A box between two corners, axis-aligned. */
function box(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) {
    const P = (x: number, y: number, z: number): V3 => [x, y, z];
    m.quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), c, [0, 0, 1]);
    m.quad(P(x1, y0, z0), P(x0, y0, z0), P(x0, y1, z0), P(x1, y1, z0), c, [0, 0, -1]);
    m.quad(P(x0, y0, z0), P(x0, y0, z1), P(x0, y1, z1), P(x0, y1, z0), c, [-1, 0, 0]);
    m.quad(P(x1, y0, z1), P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), c, [1, 0, 0]);
    m.quad(P(x0, y1, z1), P(x1, y1, z1), P(x1, y1, z0), P(x0, y1, z0), c, [0, 1, 0]);
}

export type FlagKind = 'sweden' | 'white';

/**
 * A flagpole at (x, z) with a flag hanging out along the direction (dx, dz), as if in a light
 * breeze. Sweden: blue with the yellow Nordic cross; white: a plain white municipal flag.
 */
export function flagpole(m: MeshBuilder, heightAt: HeightAt, x: number, z: number, kind: FlagKind, dx = 1, dz = 0, h = 10) {
    const g = heightAt(x, z), r = 0.06;
    box(m, x - r, x + r, g, g + h, z - r, z + r, POLE);
    box(m, x - 0.1, x + 0.1, g + h, g + h + 0.12, z - 0.1, z + 0.1, POLE);
    box(m, x - 0.18, x + 0.18, g - 0.1, g + 0.15, z - 0.18, z + 0.18, new Color('#9a9894'));
    const L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    const fw = 2.4, fh = 1.5, top = g + h - 0.15;
    // the flag in a few panels, with a slight wave
    const N = 8;
    const at = (s: number, t: number): V3 => {
        const along = s * fw, wave = Math.sin(s * Math.PI * 1.6) * 0.12 * s;
        return [x + ux * (along + r) - uz * wave, top - t * fh, z + uz * (along + r) + ux * wave];
    };
    const colour = (s: number, t: number) => {
        if (kind === 'white') return WHITE;
        const sx = s * 16, ty = t * 10;            // the Swedish flag is 5+2+9 by 4+2+4
        return (sx > 5 && sx < 7) || (ty > 4 && ty < 6) ? YELLOW : BLUE;
    };
    const cuts = kind === 'sweden' ? [0, 5 / 16, 7 / 16, 1] : [0, 1];
    const rows = kind === 'sweden' ? [0, 0.4, 0.6, 1] : [0, 1];
    const n: V3 = [-uz, 0, ux];
    for (let i = 0; i < N; i++) {
        const s0 = i / N, s1 = (i + 1) / N;
        for (const c of cuts.slice(0, -1).map((c0, k) => [c0, cuts[k + 1]] as const)) {
            const a0 = Math.max(s0, c[0]), a1 = Math.min(s1, c[1]);
            if (a1 <= a0) continue;
            for (let k = 0; k + 1 < rows.length; k++) {
                const col = colour((a0 + a1) / 2, (rows[k] + rows[k + 1]) / 2);
                m.quad(at(a0, rows[k]), at(a1, rows[k]), at(a1, rows[k + 1]), at(a0, rows[k + 1]), col, n);
                m.quad(at(a1, rows[k]), at(a0, rows[k]), at(a0, rows[k + 1]), at(a1, rows[k + 1]), col, [-n[0], 0, -n[2]]);
            }
        }
    }
}

/** World point of a building frame (u along the angle, v across), for placing props by a facade. */
export const framePoint = (cx: number, cz: number, angle: number, u: number, v: number): [number, number] => {
    const c = Math.cos(angle), s = Math.sin(angle);
    return [cx + u * c - v * s, cz + u * s + v * c];
};

/** Everything hand-placed in this tile, as one vertex-coloured geometry. */
export function buildProps(heightAt: HeightAt) {
    const m = new MeshBuilder();
    // Kommunhuset (w70161560): four flagpoles in front of the square front, Swedish flags inside,
    // white municipal flags outside
    const KH = { cx: 261.24, cz: -27.24, angle: 0.1681 };
    const [ex, ez] = [Math.cos(KH.angle + Math.PI / 2), Math.sin(KH.angle + Math.PI / 2)];   // along the front, south
    for (const [v, kind] of [[-21.5, 'white'], [-14.5, 'sweden'], [14.5, 'sweden'], [21.5, 'white']] as const) {
        const [x, z] = framePoint(KH.cx, KH.cz, KH.angle, -35.5, v);
        flagpole(m, heightAt, x, z, kind, ex, ez);
    }
    // S:a Torggatan (w378370287), Harabas: three low concrete planters round the café terrace at
    // the east end, two taller ones flanking the café window, and an A-board at the east corner
    {
        const H = { cx: 118.42, cz: -9.92, angle: 0.1713 };
        const [dx, dz] = [Math.cos(H.angle), Math.sin(H.angle)];
        for (const [u, v, s, h] of [[7.0, -6.1, 0.7, 0.5], [6.1, -6.1, 0.7, 0.5], [5.2, -6.1, 0.7, 0.5], [3.7, -5.0, 0.6, 0.7], [2.4, -5.0, 0.6, 0.7]] as const) {
            const [x, z] = framePoint(H.cx, H.cz, H.angle, u, v);
            planter(m, x, z, heightAt(x, z), dx, dz, s, h);
        }
        const [x, z] = framePoint(H.cx, H.cz, H.angle, 10.3, -6.8);
        aBoard(m, x, z, heightAt(x, z), dz, -dx, new Color('#d9c9a6'));
        // the café table between the low planters and the tall ones, chairs facing across
        const [tx, tz] = framePoint(H.cx, H.cz, H.angle, 4.65, -5.45);
        bistroSet(m, tx, tz, heightAt(tx, tz), -dz, dx, 0.3);
    }
    // Norra Torggatan 3 (w378370302): Tidsbutiken's white A-board east of its shop windows
    {
        const N = { cx: 108.18, cz: -97.42, angle: 0.1674 };
        const [x, z] = framePoint(N.cx, N.cz, N.angle, 8.4, 8.6);
        aBoard(m, x, z, heightAt(x, z), -Math.sin(N.angle), Math.cos(N.angle), new Color('#ece9e1'));
        // a bistro table and two chairs in front of the second shop window
        const [tx, tz] = framePoint(N.cx, N.cz, N.angle, 5.6, 8.5);
        bistroSet(m, tx, tz, heightAt(tx, tz), Math.cos(N.angle), Math.sin(N.angle));
    }
    return m.geometry();
}
