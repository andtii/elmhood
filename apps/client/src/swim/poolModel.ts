// A pool as it is drawn and as it is solid: tiles with a dark line down each lane, ropes with floats between them, the
// ladders, starting blocks and springboards at the deep end, and the water with light playing in it. Fetched only when
// somebody comes near a hall with one (Swim.tsx). Lit alike day and night, as the halls are.
import { CanvasTexture, DoubleSide, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping, SRGBColorSpace } from 'three';
import { MeshBuilder, standingBox, type V3 } from '@elmhood/town-kit';
import { WATER_ORDER } from '../world/water/material.ts';
import { BOARD, SLOPE, bottomAt, onPool, poolLevel, type Pool } from './pool.ts';

const TILE = new Color('#cfe9ee'), WALL = new Color('#b9dde5'), LINE = new Color('#27507a'), RIM = new Color('#e9eef0'), STEEL = new Color('#c9ced2'), BLOCK = new Color('#eef1f2'), GRIP = new Color('#3d6f9e');
const FLOATS = [new Color('#d8483f'), new Color('#f4f4f1'), new Color('#2f6fb0'), new Color('#f4f4f1')] as const;
/** Behind a springboard its steps go up over so many metres. */
const STEPS = 1.3;

const P = (p: Pool, a: number, b: number, y: number): V3 => { const [x, z] = onPool(p, a, b); return [x, y, z]; };
const across = (p: Pool): [number, number] => [-Math.sin(p.yaw), -Math.cos(p.yaw)];
/** The bottom's lengths, each flat or one slope: from, to (m from the middle). */
const parts = (p: Pool): [number, number][] => { const at = [-0.5, SLOPE[0] - 0.5, SLOPE[1] - 0.5, 0.5].map((t) => t * p.len); return [0, 1, 2].map((i) => [at[i]!, at[i + 1]!]); };
const low = (p: Pool, a: number) => { const [x, z] = onPool(p, a, 0); return bottomAt(p, x, z); };

/** The basin: its bottom and its walls up to the floor, faces inward. */
function basin(m: MeshBuilder, p: Pool) {
    const hb = p.wid / 2, ha = p.len / 2, [ux, uz] = across(p);
    for (const [a0, a1] of parts(p)) {
        const y0 = low(p, a0), y1 = low(p, a1);
        m.quad(P(p, a0, -hb, y0), P(p, a0, hb, y0), P(p, a1, hb, y1), P(p, a1, -hb, y1), TILE, [0, 1, 0]);
        for (const s of [-1, 1]) m.quad(P(p, a0, s * hb, y0), P(p, a1, s * hb, y1), P(p, a1, s * hb, p.y), P(p, a0, s * hb, p.y), WALL, [uz * s, 0, -ux * s]);
    }
    for (const s of [-1, 1]) { const y = low(p, s * ha); m.quad(P(p, s * ha, -hb, y), P(p, s * ha, hb, y), P(p, s * ha, hb, p.y), P(p, s * ha, -hb, p.y), WALL, [-ux * s, 0, -uz * s]); }
}

/** A springboard and what it stands on. */
function board(m: MeshBuilder, p: Pool, b: number) {
    const ha = p.len / 2, [ux, uz] = across(p), top = p.y + BOARD.up, mid = (BOARD.back - BOARD.out) / 2, half = (BOARD.back + BOARD.out) / 2;
    const box = (a: number, off: number, y0: number, y1: number, along: number, wide: number, c: Color) => { const [x, z] = onPool(p, a, off); standingBox(m, x, z, y0, y1, along, wide, ux, uz, c); };
    box(ha + mid, b, top - BOARD.thick, top, half, BOARD.wid / 2, GRIP);
    m.quad(P(p, ha - BOARD.out, b - BOARD.wid / 2, top - BOARD.thick), P(p, ha - BOARD.out, b + BOARD.wid / 2, top - BOARD.thick), P(p, ha + BOARD.back, b + BOARD.wid / 2, top - BOARD.thick), P(p, ha + BOARD.back, b - BOARD.wid / 2, top - BOARD.thick), BLOCK, [0, -1, 0]);
    for (const a of [0.55, BOARD.back - 0.25]) box(ha + a, b, p.y, top - BOARD.thick, 0.12, BOARD.wid / 2 - 0.05, BLOCK);
}

/** Its steps as they are walked on: a slope. */
function slope(m: MeshBuilder, p: Pool, b: number) {
    const a0 = p.len / 2 + BOARD.back, w = BOARD.wid / 2, top = p.y + BOARD.up;
    m.quad(P(p, a0, b - w, top), P(p, a0, b + w, top), P(p, a0 + STEPS, b + w, p.y), P(p, a0 + STEPS, b - w, p.y), BLOCK, [0, 1, 0]);
}

/** Where the starting blocks stand along the deep end: before each lane with no springboard in its way. */
export const blocks = (p: Pool): number[] => Array.from({ length: p.lanes }, (_, i) => ((i + 0.5) / p.lanes - 0.5) * p.wid).filter((b) => !p.boards?.some((o) => Math.abs(o - b) < 0.9));
const block = (m: MeshBuilder, p: Pool, b: number) => { const [x, z] = onPool(p, p.len / 2 + 0.38, b), [ux, uz] = across(p); standingBox(m, x, z, p.y, p.y + 0.45, 0.25, 0.25, ux, uz, BLOCK); };

/** What is solid of it: the basin, the blocks, the boards with their slopes. */
export function poolSolid(p: Pool): { vertices: Float32Array; indices: Uint32Array } {
    const m = new MeshBuilder();
    basin(m, p);
    for (const b of blocks(p)) block(m, p, b);
    for (const b of p.boards ?? []) { board(m, p, b); slope(m, p, b); }
    return m.trimesh();
}

/** Light through moving water, a tile of it: thin bright lines. The same all round, so it repeats without a seam. */
function caustics(): CanvasTexture {
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    const g = c.getContext('2d')!, img = g.createImageData(n, n), T = (Math.PI * 2) / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const u = x * T, v = y * T, w = Math.sin(u + 1.3 * Math.sin(2 * v)) + Math.sin(2 * v + 1.1 * Math.sin(u + v)) + Math.sin(u - 2 * v + 0.9 * Math.sin(3 * u));
        const l = Math.max(0, 1 - Math.abs(w) * 1.6) ** 2, i = (y * n + x) * 4;
        img.data[i] = 118 + 120 * l; img.data[i + 1] = 206 + 45 * l; img.data[i + 2] = 218 + 35 * l; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4;
    return t;
}

/** The pool to draw, two draw calls: `tick` moves the light in the water. */
export function buildPool(p: Pool): { object: Group; tick(t: number): void; dispose(): void } {
    const m = new MeshBuilder(), [ux, uz] = across(p), ha = p.len / 2, hb = p.wid / 2, level = poolLevel(p);
    const box = (a: number, b: number, y0: number, y1: number, along: number, wide: number, c: Color) => { const [x, z] = onPool(p, a, b); standingBox(m, x, z, y0, y1, along, wide, ux, uz, c); };
    basin(m, p);
    // a line down the middle of each lane, with its cross short of the walls
    for (let i = 0; i < p.lanes; i++) {
        const b = ((i + 0.5) / p.lanes - 0.5) * p.wid, e = ha - 1.6;
        for (const [q0, q1] of parts(p)) { const a0 = Math.max(q0, -e), a1 = Math.min(q1, e); m.quad(P(p, a0, b - 0.12, low(p, a0) + 0.012), P(p, a0, b + 0.12, low(p, a0) + 0.012), P(p, a1, b + 0.12, low(p, a1) + 0.012), P(p, a1, b - 0.12, low(p, a1) + 0.012), LINE, [0, 1, 0]); }
        for (const s of [-1, 1]) { const y = low(p, s * e) + 0.014; m.quad(P(p, s * e - 0.12, b - 0.5, y), P(p, s * e - 0.12, b + 0.5, y), P(p, s * e + 0.12, b + 0.5, y), P(p, s * e + 0.12, b - 0.5, y), LINE, [0, 1, 0]); }
    }
    // the rim, a hair over the floor round it
    for (const s of [-1, 1]) { box(s * (ha + 0.15), 0, p.y, p.y + 0.012, 0.15, hb + 0.3, RIM); box(0, s * (hb + 0.15), p.y, p.y + 0.012, ha, 0.15, RIM); }
    // the ropes: floats half in the water, a metre of each colour
    for (let i = 1; i < p.lanes; i++) for (let k = 0, n = Math.round(p.len); k < n; k++) box(((k + 0.5) / n - 0.5) * p.len, (i / p.lanes - 0.5) * p.wid, level - 0.05, level + 0.05, p.len / n / 2 - 0.02, 0.05, FLOATS[k % 4]!);
    // a ladder near each corner of the long sides
    for (const s of [-1, 1]) for (const a of [-ha + 1.4, ha - 1.4]) {
        for (const d of [-0.25, 0.25]) { box(a + d, s * (hb - 0.06), level - 1, p.y + 0.8, 0.02, 0.02, STEEL); box(a + d, s * (hb + 0.45), p.y, p.y + 0.8, 0.02, 0.02, STEEL); box(a + d, s * (hb + 0.2), p.y + 0.78, p.y + 0.82, 0.02, 0.27, STEEL); }
        for (let k = 0; k < 3; k++) box(a, s * (hb - 0.06), level - 0.25 - k * 0.3, level - 0.21 - k * 0.3, 0.25, 0.04, STEEL);
    }
    for (const b of blocks(p)) block(m, p, b);
    for (const b of p.boards ?? []) {
        board(m, p, b);
        for (let k = 0; k < 4; k++) box(ha + BOARD.back + ((k + 0.5) * STEPS) / 4, b, p.y, p.y + BOARD.up * (1 - (k + 0.5) / 4), STEPS / 8, BOARD.wid / 2, BLOCK);
        for (const s of [-1, 1]) { const w = s * (BOARD.wid / 2 + 0.05); for (const a of [0.3, BOARD.back]) box(ha + a, b + w, p.y, p.y + BOARD.up + 0.8, 0.02, 0.02, STEEL); box(ha + (0.3 + BOARD.back) / 2, b + w, p.y + BOARD.up + 0.78, p.y + BOARD.up + 0.82, (BOARD.back - 0.3) / 2, 0.02, STEEL); }
    }
    const object = new Group(), tiles = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), light = caustics();
    light.repeat.set(p.wid / 3, p.len / 3);
    const surface = new MeshBasicMaterial({ map: light, side: DoubleSide, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
    surface.forceSinglePass = true;
    const solid = new Mesh(m.geometry(), tiles), water = new Mesh(new PlaneGeometry(p.wid, p.len).rotateX(-Math.PI / 2), surface);
    water.position.set(p.x, level, p.z); water.rotation.y = p.yaw; water.renderOrder = WATER_ORDER;
    solid.name = 'pool'; water.name = 'pool water';
    object.add(solid, water);
    return {
        object,
        tick(t) { light.offset.set(0.12 * Math.sin(t * 0.23), (t * 0.02) % 1); },
        dispose() { solid.geometry.dispose(); water.geometry.dispose(); tiles.dispose(); surface.dispose(); light.dispose(); },
    };
}
