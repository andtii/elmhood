import * as T from 'three';
import { Model, pine } from '../world/model.ts';
import { circlesOf, heightOf } from './sim.ts';
import type { Hole } from './course.ts';

/** Inlaid measuring strips, turned pegs and, with `wood`, a little forest cut from stained wood. */
export function bench(h: Hole, wood = true) {
    const m = new Model();
    m.block('#163f45', [0, -0.31, -3.7], [5.4, 0.36, 9.5]);
    for (let i = -8; i <= 8; i++) {
        const x = i * 0.3;
        m.block(['#bc7f51', '#d1965e', '#c38753'][Math.abs(i) % 3]!, [x, -0.12, -3.7], [0.297, 0.06, 9.2]);
        for (let j = 0; j < 7; j++)
            m.block(
                '#aa7149',
                [x - 0.12 + j * 0.04, -0.089, -4 + Math.sin(j * i) * 2],
                [0.005, 0.002, 2.4 + Math.cos(j + i)],
                [0, 0.004 * Math.cos(j), 0],
            );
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

/** Mark the actual obstacle, e.g. trace the spiral, a bridge parapet or a tunnel mouth. */
export function bulbs(h: Hole) {
    const m = new Model();
    const add = (x: number, y: number, d: number) => m.oval('#ffe699', [x, heightOf(h, x, y) + d, -y], [0.026, 0.026, 0.026]);
    if (h.theme === 'bun')
        h.walls![0]!.forEach(([x, y], i) => {
            if (i % 2 === 0) add(x, y, 0.136);
        });
    else if (h.theme === 'bridge' || h.theme === 'finale') {
        const w = h.theme === 'bridge' ? 0.5 : 1;
        for (let i = 0; i < 14; i++) for (const side of [-w, w]) add(side, 2.45 + i * 0.18, 0.136);
    } else if (h.tunnels && h.theme !== 'hide') {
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
