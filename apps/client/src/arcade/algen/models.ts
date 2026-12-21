import * as T from 'three';
import { painted, placed, joined, rod } from '../../world/painted.ts';
import { rng } from '../games/kit.ts';
import { NX, NY } from '../games/algenPreview.ts';

type V = [number, number, number];
export class Model {
    parts: T.BufferGeometry[] = [];
    add(g: T.BufferGeometry, c: string, at: V, size?: V, turn?: V) {
        this.parts.push(painted(placed(g, at, size, turn), c));
    }
    oval(c: string, at: V, r: V, turn?: V, detail = 0) {
        this.add(new T.DodecahedronGeometry(1, detail), c, at, r, turn);
    }
    block(c: string, at: V, size: V, turn?: V) {
        this.add(new T.BoxGeometry(), c, at, size, turn);
    }
    stick(c: string, a: V, b: V, r: number) {
        this.parts.push(painted(rod(new T.Vector3(...a), new T.Vector3(...b), r), c));
    }
    mesh() {
        return new T.Mesh(joined(this.parts, true), new T.MeshLambertMaterial({ vertexColors: true }));
    }
}

const cocoa = '#673731',
    dark = '#351f2a',
    velvet = '#ffcb79',
    fur = '#ac5430';
export function moose(calf = false) {
    const root = new T.Group(),
        body = new Model(),
        face = new Model();
    const coat = calf ? '#de8843' : fur;
    body.oval(coat, [0, 0.82, 0], [0.47, 0.5, 0.75], undefined, 1);
    body.oval('#ffe3af', [0, 0.92, -0.71], [0.15, 0.14, 0.12]);
    body.oval(coat, [0, 1.12, 0.43], [0.41, 0.57, 0.41]);
    body.oval('#ef392a', [0, 1.16, 0.41], [0.5, 0.2, 0.52], undefined, 1);
    body.block('#e42724', [-0.36, 1.14, -0.12], [0.23, 0.12, 0.87], [-0.17, 0.23, 0]);
    body.block('#ffd45a', [-0.44, 1.08, -0.43], [0.24, 0.13, 0.09], [-0.17, 0.23, 0]);
    body.oval('#ffbb38', [0, 1, 0.91], [0.11, 0.13, 0.1]);
    face.oval(coat, [0, 0, 0], [0.56, 0.5, 0.52], undefined, 1);
    face.oval('#ef975c', [0, -0.16, 0.45], [0.54, 0.36, 0.48], undefined, 1);
    face.oval(cocoa, [0, -0.1, 0.76], [0.45, 0.24, 0.2], undefined, 1);
    face.oval(dark, [0, -0.41, 0.63], [0.21, 0.04, 0.12]);
    const legs = [];
    for (const s of [-1, 1]) {
        face.oval(dark, [s * 0.21, -0.055, 0.928], [0.067, 0.062, 0.025]);
        face.oval(cocoa, [s * 0.58, 0.22, -0.06], [0.31, 0.15, 0.13], [0, 0, s * 0.51]);
        face.oval('#f7997e', [s * 0.62, 0.235, 0.037], [0.2, 0.075, 0.05], [0, 0, s * 0.51]);
        face.oval('#fff8d7', [s * 0.353, 0.117, 0.35], [0.134, 0.166, 0.12], undefined, 1);
        face.oval('#241627', [s * 0.353, 0.12, 0.404], [0.114, 0.14, 0.112], undefined, 1);
        face.oval('#ffffff', [s * 0.353 - 0.03, 0.176, 0.501], [0.039, 0.045, 0.02]);
        face.oval('#fd8257', [s * 0.465, -0.025, 0.275], [0.094, 0.05, 0.058]);
        if (!calf) {
            face.stick(velvet, [s * 0.28, 0.29, -0.15], [s * 0.77, 0.68, -0.2], 0.092);
            face.oval(velvet, [s * 0.78, 0.69, -0.2], [0.42, 0.21, 0.122], [0, 0, s * 0.45]);
            for (let i = 0; i < 3; i++) {
                const x = 0.5 + i * 0.255,
                    y = 0.59 + i * 0.099;
                face.stick(velvet, [s * x, y, -0.2], [s * (x + 0.106 * i), y + 0.34, -0.14], 0.078);
                face.oval(velvet, [s * (x + 0.106 * i), y + 0.34, -0.14], [0.082, 0.088, 0.082]);
            }
        }
        for (const f of [-1, 1]) {
            const leg = new Model();
            leg.block(cocoa, [0, -0.24, 0], [0.207, 0.5, 0.214]);
            leg.block(dark, [0, -0.49, 0.018], [0.236, 0.19, 0.28]);
            const l = leg.mesh();
            l.position.set(0.248 * s, 0.6, 0.4 * f);
            root.add(l);
            legs.push({ l, side: s * f });
        }
    }
    for (let i = -1; i <= 1; i++) face.oval(fur, [i * 0.115, 0.444, 0.12], [0.107, 0.16, 0.08], [0, 0, -0.39 + i * 0.37]);
    const head = face.mesh();
    head.position.set(0, 1.66, 0.58);
    root.add(body.mesh(), head);
    return { root, head, legs };
}

export const seasons = [
    ['#93ca52', '#84bd4b', '#12644d', '#248554', '#54b957'],
    ['#efaf50', '#e69c40', '#91383a', '#e55428', '#ff9927'],
    ['#e7faff', '#cfe9fa', '#206188', '#559bb0', '#ffffff'],
    ['#b2dc68', '#a4d05d', '#376a59', '#ec7192', '#ffb9ab'],
] as const;
export function pine(m: Model, x: number, y: number, z: number, h: number, season = 0) {
    m.block('#774535', [x, y + h * 0.24, z], [h * 0.135, h * 0.48, h * 0.135]);
    for (let j = 0; j < 3; j++)
        m.add(
            new T.CylinderGeometry(0.025, 0.31 - j * 0.052, 0.42, 8),
            seasons[season]![j + 2]!,
            [x, y + h * (0.43 + 0.19 * j), z],
            [h, h, h],
            [0, j * 0.43, 0],
        );
}
function mushroom(m: Model, x: number, y: number, z: number, h: number) {
    m.block('#ffe4ac', [x, y + h * 0.32, z], [h * 0.33, h * 0.65, h * 0.33]);
    m.oval('#f23128', [x, y + h * 0.74, z], [h * 0.68, h * 0.41, h * 0.68]);
    for (let i = 0; i < 6; i++)
        m.oval('#fff5d2', [x + h * 0.4 * Math.sin(i), y + h, z + h * 0.39 * Math.cos(i)], [h * 0.094, h * 0.083, h * 0.09]);
}

export function fruit(gold: boolean) {
    const m = new Model();
    for (const s of [-1, 1]) {
        m.oval('#196c38', [s * 0.165, 0.355, 0], [0.235, 0.12, 0.074], [0, 0, s * 0.59]);
        m.oval(gold ? '#ffae00' : '#f71236', [s * 0.15, 0, 0], [0.255, 0.27, 0.25], undefined, 1);
        m.oval('#fff7b2', [s * 0.15 - 0.068, 0.137, 0.187], [0.062, 0.056, 0.043]);
    }
    return m.mesh();
}

export function clearing(season: number) {
    const m = new Model(),
        r = rng(384);
    m.block('#764f49', [0, -0.46, 0], [NX, 0.69, NY]);
    for (let x = 0; x < NX; x++)
        for (let y = 0; y < NY; y++) {
            const a = x - (NX - 1) / 2,
                b = y - (NY - 1) / 2;
            m.block(seasons[season]![(x + y) % 2]!, [a, -0.138, b], [1, 0.275, 1]);
            for (let k = 0; k < 3; k++) {
                const u = a + r() - 0.5,
                    v = b + r() - 0.5;
                m.block(k === 0 ? '#ffffff' : seasons[season]![1], [u, 0.004, v], [0.03 + r() * 0.07, 0.008, 0.038]);
            }
            if (x === 0 || x === NX - 1 || y === 0 || y === NY - 1) {
                const u = a * 1.081,
                    v = b * 1.069;
                m.oval(r() < 0.5 ? '#ac7f64' : '#966856', [u, -0.43, v], [0.57, 0.344 + r() * 0.069, 0.57]);
                if (r() < 0.4) m.oval('#80b441', [u, -0.136, v], [0.28, 0.116, 0.28]);
            }
        }
    return m.mesh();
}

// A little headland for the title portrait.
export function headland() {
    const m = new Model(),
        r = rng(99);
    m.oval('#77a739', [0, -0.57, 0], [5.7, 0.58, 2.7], undefined, 2);
    for (let i = 0; i < 170; i++) {
        const x = r() * 9 - 4.5,
            z = r() * 3.5 - 1.6,
            y = -0.57 + 0.56 * Math.sqrt(Math.max(0, 1 - (x / 5.7) ** 2 - (z / 2.7) ** 2));
        if (Math.abs(x) < 0.76 && z < 1.1) continue;
        for (const s of [-1, 1])
            m.oval(i % 3 ? '#619433' : '#bbda4c', [x + s * 0.06, y, z], [0.064, 0.1 + r() * 0.19, 0.061], [0, 0, -s * 0.44]);
        if (i % 4 === 0) m.oval(i % 8 ? '#fffad1' : '#ffb329', [x, y + 0.16, z], [0.087, 0.079, 0.085]);
    }
    for (const s of [-1, 1]) {
        pine(m, 3 * s, -0.22, -1.3, 3.8);
        pine(m, 2.14 * s, -0.17, -1, 1.85);
        mushroom(m, 1.28 * s, -0.065, 0.82, 0.39);
        mushroom(m, 1.56 * s, -0.1, 0.67, 0.25);
    }
    return m.mesh();
}
