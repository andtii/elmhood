import * as T from 'three';
import { Model, pine } from '../world/model.ts';
import { circlesOf, CUP_R, heightOf, heightOn, ready } from './sim.ts';
import type { Hole } from './course.ts';

/** The table's top, and how deep it is open where a floor dips under it. */
const TOP = -0.09, OPEN = -0.21;

/** Half the side of the opening in the table under the cup, for a hollow that goes deeper than the table's top; 0: none. */
function opening(h: Hole): number {
    if (!h.decks) return 0;
    const { cup } = ready(h), [cx, cy] = h.cup;
    let r = 0;
    for (let k = 0; k < 8; k++) for (let d = 0; d < 0.6; d += 0.02) {
        const x = cx + Math.cos((k * Math.PI) / 4) * d, y = cy + Math.sin((k * Math.PI) / 4) * d;
        if (heightOn(cup, x, y) > TOP + 0.01) break;
        r = Math.max(r, d + 0.02);
    }
    return r && Math.max(r, CUP_R + 0.02);
}

/** Inlaid measuring strips, turned pegs and, with `wood`, a little forest cut from stained wood. */
export function bench(h: Hole, wood = true) {
    const m = new Model(), open = opening(h);
    m.block('#163f45', [0, (OPEN - 0.49) / 2, -3.7], [5.4, OPEN + 0.49, 9.5]);
    /** Along the table at x, `w` wide: in two pieces where the opening is. */
    const along = (colour: string, x: number, w: number, y: number, hh: number, z: number, long: number, turn?: [number, number, number]) => {
        const [z0, z1] = [z - long / 2, z + long / 2], [a, b] = [-h.cup[1] - open, -h.cup[1] + open];
        const cut = open > 0 && Math.abs(x - h.cup[0]) < open + w / 2 && a < z1 && b > z0;
        for (const [from, to] of cut ? [[z0, a], [b, z1]] as const : [[z0, z1]] as const) if (to > from) m.block(colour, [x, y, (from + to) / 2], [w, hh, to - from], turn);
    };
    for (let i = -8; i <= 8; i++) {
        const x = i * 0.3;
        along(['#bc7f51', '#d1965e', '#c38753'][Math.abs(i) % 3]!, x, 0.297, (TOP + OPEN) / 2, TOP - OPEN, -3.7, 9.2);
        for (let j = 0; j < 7; j++) along('#aa7149', x - 0.12 + j * 0.04, 0.005, TOP + 0.001, 0.002, -4 + Math.sin(j * i) * 2, 2.4 + Math.cos(j + i), [0, 0.004 * Math.cos(j), 0]);
    }
    for (const side of [-1, 1]) {
        m.block('#164447', [side * 2.39, -0.07, -3.7], [0.35, 0.04, 9.25]);
        m.block('#ffc66b', [side * 2.2, -0.07, -3.7], [0.024, 0.05, 9.25]);
        for (let j = 0; j <= 80; j++) m.block('#ffe4a8', [side * 2.3, -0.048, -j * 0.1], [j % 10 ? 0.055 : 0.15, 0.004, 0.012]);
        for (const z of [0.6, -8]) {
            m.add(new T.CylinderGeometry(0.11, 0.14, 0.12, 16), '#f3b35c', [side * 2.42, 0, z]);
            m.block('#663a25', [side * 2.42, 0.061, z], [0.14, 0.005, 0.021], [0, 0.7, 0]);
        }
        for (let j = 0; wood && j < 22; j++) {
            const z = -j * 0.54 + 1;
            const x = side * (2.9 + 0.43 * Math.sin(j * 2.8) ** 2);
            pine(m, x, -0.7, z, 0.88 + 0.72 * Math.cos(j * 2 + side) ** 2, 0);
            m.oval('#325754', [x, -0.54, z], [0.53, 0.39, 0.61]);
        }
        for (let j = 0; wood && j < 12; j++) pine(m, side * j * 0.6, -0.65, -9 - Math.sin(j), 1.6 + Math.cos(j * side) * 0.8, 0);
    }
    return m.mesh();
}

export function putter() {
    const m = new Model();
    m.add(new T.CylinderGeometry(0.043, 0.043, 0.23, 16), '#d78b36', [0, 0, 0], [1, 1, 1], [0, 0, Math.PI / 2]);
    m.block('#153841', [0, 0, -0.032], [0.218, 0.06, 0.022]);
    m.block('#fff4cf', [0, 0.043, 0], [0.01, 0.003, 0.065]);
    m.stick('#e8d6aa', [-0.08, 0, 0], [-0.44, 0.78, 0.08], 0.012);
    m.stick('#1c443e', [-0.35, 0.58, 0.06], [-0.47, 0.85, 0.085], 0.021);
    return m.mesh();
}

/** Mark the actual obstacle, e.g. trace the spiral, a parapet or a tunnel mouth. */
export function bulbs(h: Hole) {
    const m = new Model();
    const add = (x: number, y: number, d: number) => m.oval('#ffe699', [x, heightOf(h, x, y) + d, -y], [0.026, 0.026, 0.026]);
    if (h.theme === 'bun')
        h.walls![0]!.forEach(([x, y], i) => {
            if (i % 2 === 0) add(x, y, 0.136);
        });
    else if (h.theme === 'finale') {
        for (let i = 0; i < 14; i++) for (const side of [-1, 1]) add(side, 2.45 + i * 0.18, 0.136);
    } else if (h.tunnels) {
        for (const {
            a: [x, y],
            ar,
        } of h.tunnels)
            for (let j = 0; j <= 10; j++) {
                const a = (j * Math.PI) / 10;
                add(x + (ar + 0.045) * Math.cos(a), y - 0.07, 0.04 + (ar + 0.045) * Math.sin(a));
            }
    } else
        for (const [x, y, r] of circlesOf(h)) {
            for (let i = 0; i < 12; i++) add(x + (r + 0.025) * Math.sin((i * Math.PI) / 6), y + (r + 0.025) * Math.cos((i * Math.PI) / 6), 0.04);
        }
    if (!m.parts.length) return null;
    const mesh = m.mesh();
    mesh.material.emissive.set('#ff9d27');
    return mesh;
}
