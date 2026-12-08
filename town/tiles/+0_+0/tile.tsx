// Hand-placed things for tile +0_+0 (the station area).
//
// The footbridge over the tracks at the south end of the station: a covered steel truss bridge
// with glazed sides, a long stair down to the square beside the station, and lift towers at both
// ends. Line and stair positions from OSM (footway w437879988 bridge, steps w1446700353);
// look from the Street View reference. Deck and stair are walkable (fixed trimesh colliders).
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Color, DoubleSide, Group, Mesh, MeshStandardMaterial } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';
import type { TileLayerProps } from '../../../apps/client/src/world/detail.ts';

type XZ = [number, number];
const STEEL = new Color('#2c3033'), DECK = new Color('#8e8b85'), ROOF = new Color('#3a3f43'), CONCRETE = new Color('#a8a59e');

const WEST: XZ = [-35.42, -39.94];      // bridge ends (world x, z)
const EAST: XZ = [17.11, -30.35];
const STAIR_TOP: XZ = [25.33, -35.89];  // long stair beside the station's south end
const STAIR_FOOT: XZ = [23.35, -23.95];
const CLEAR = 7.2;   // deck above the rail level
const WIDTH = 3.2, TRUSS_H = 2.6;

export default component<TileLayerProps>((ctx) => {
    const h = ctx.props.heightAt;
    const deckY = Math.max(h(...WEST), h(...EAST), h(-8, -35)) + CLEAR;

    const steel = new MeshBuilder(), deck = new MeshBuilder(), glass = new MeshBuilder();
    const walk = new MeshBuilder(); // collider surfaces only

    /** Oriented box between two points in plan, from y0 to y1, `w` wide. */
    const beam = (m: MeshBuilder, a: XZ, b: XZ, y0a: number, y0b: number, w: number, t: number, col: Color) => {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
        const nx = (-dz / L) * (w / 2), nz = (dx / L) * (w / 2);
        const c = (p: XZ, y: number, s: number): V3 => [p[0] + nx * s, y, p[1] + nz * s];
        const A0 = c(a, y0a, -1), A1 = c(a, y0a, 1), B0 = c(b, y0b, -1), B1 = c(b, y0b, 1);
        const T = (v: V3): V3 => [v[0], v[1] + t, v[2]];
        m.quad(T(A0), T(B0), T(B1), T(A1), col, [0, 1, 0]);
        m.quad(A0, B0, B1, A1, col, [0, -1, 0]);
        m.quad(A0, B0, T(B0), T(A0), col, [-nx, 0, -nz]);
        m.quad(A1, B1, T(B1), T(A1), col, [nx, 0, nz]);
        m.quad(A0, A1, T(A1), T(A0), col, [-dx, 0, -dz]);
        m.quad(B0, B1, T(B1), T(B0), col, [dx, 0, dz]);
    };
    const post = (m: MeshBuilder, p: XZ, y0: number, y1: number, r: number, col: Color) =>
        beam(m, [p[0] - r, p[1]], [p[0] + r, p[1]], y0, y0, r * 2, y1 - y0, col);
    const lerp = (a: XZ, b: XZ, t: number): XZ => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const side = (a: XZ, b: XZ, s: number): [XZ, XZ] => {
        const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
        const ox = (-dz / L) * s, oz = (dx / L) * s;
        return [[a[0] + ox, a[1] + oz], [b[0] + ox, b[1] + oz]];
    };

    // ---- bridge span -----------------------------------------------------------------------
    beam(deck, WEST, EAST, deckY - 0.45, deckY - 0.45, WIDTH, 0.45, DECK);
    beam(walk, WEST, EAST, deckY - 0.45, deckY - 0.45, WIDTH, 0.45, DECK);
    const span = Math.hypot(EAST[0] - WEST[0], EAST[1] - WEST[1]);
    const bays = Math.round(span / 2.6);
    for (const s of [-WIDTH / 2, WIDTH / 2]) {
        const [a, b] = side(WEST, EAST, s);
        beam(steel, a, b, deckY - 0.5, deckY - 0.5, 0.22, 0.3, STEEL);           // bottom chord
        beam(steel, a, b, deckY + TRUSS_H, deckY + TRUSS_H, 0.22, 0.25, STEEL); // top chord
        for (let i = 0; i <= bays; i++) {
            const p = lerp(a, b, i / bays);
            post(steel, p, deckY - 0.2, deckY + TRUSS_H, 0.09, STEEL);
            if (i < bays) { // diagonal as a thin sloped beam
                const q = lerp(a, b, (i + 1) / bays);
                const flip = i % 2 === 0;
                beam(steel, p, q, flip ? deckY - 0.2 : deckY + TRUSS_H - 0.15, flip ? deckY + TRUSS_H - 0.15 : deckY - 0.2, 0.1, 0.12, STEEL);
            }
        }
        // glazing between the chords
        glass.quad([a[0], deckY, a[1]], [b[0], deckY, b[1]], [b[0], deckY + TRUSS_H, b[1]], [a[0], deckY + TRUSS_H, a[1]], STEEL);
        // handrail inside
        const [ia, ib] = side(WEST, EAST, s * 0.9);
        beam(steel, ia, ib, deckY + 0.95, deckY + 0.95, 0.06, 0.05, STEEL);
    }
    beam(steel, WEST, EAST, deckY + TRUSS_H + 0.25, deckY + TRUSS_H + 0.25, WIDTH + 0.6, 0.12, ROOF); // roof sheet

    // piers between the tracks
    for (const t of [0.22, 0.5, 0.78]) {
        const p = lerp(WEST, EAST, t);
        for (const s of [-1, 1]) {
            const [q] = side(p, EAST, s * (WIDTH / 2 - 0.2));
            post(steel, q, h(...q) - 0.3, deckY - 0.45, 0.18, STEEL);
        }
    }

    // ---- east landing + long stair down to the square ---------------------------------------
    beam(deck, EAST, STAIR_TOP, deckY - 0.45, deckY - 0.45, WIDTH, 0.45, DECK);
    beam(walk, EAST, STAIR_TOP, deckY - 0.45, deckY - 0.45, WIDTH, 0.45, DECK);
    const footY = h(...STAIR_FOOT);
    const top: XZ = STAIR_TOP, foot: XZ = STAIR_FOOT;
    const runL = Math.hypot(foot[0] - top[0], foot[1] - top[1]);
    const steps = Math.max(8, Math.round((deckY - footY) / 0.17));
    for (let i = 0; i < steps; i++) {
        const a = lerp(top, foot, i / steps), b = lerp(top, foot, (i + 1) / steps);
        const y = deckY - ((i + 1) * (deckY - footY)) / steps;
        beam(deck, a, b, y - 0.25, y - 0.25, 2.4, 0.25, CONCRETE);
    }
    // smooth ramp collider under the steps so the character controller climbs it
    beam(walk, top, foot, deckY - 0.05, footY - 0.05, 2.4, 0.05, CONCRETE);
    for (const s of [-1.25, 1.25]) {
        const [a, b] = side(top, foot, s);
        beam(steel, a, b, deckY - 0.5, footY - 0.4, 0.18, 0.35, STEEL);           // stringer
        beam(steel, a, b, deckY + 0.95, footY + 0.95, 0.06, 0.05, STEEL);         // handrail
        for (let i = 0; i <= 6; i++) { const p = lerp(a, b, i / 6); const y = deckY + (footY - deckY) * (i / 6); post(steel, p, y - 0.2, y + 0.95, 0.03, STEEL); }
        glass.quad([a[0], deckY, a[1]], [b[0], footY, b[1]], [b[0], footY + 0.95, b[1]], [a[0], deckY + 0.95, a[1]], STEEL);
    }
    for (const t of [0.3, 0.65]) { const p = lerp(top, foot, t); post(steel, p, h(...p) - 0.2, deckY + (footY - deckY) * t - 0.5, 0.14, STEEL); }

    // ---- lift towers at both ends -----------------------------------------------------------
    for (const [p, toward] of [[EAST, WEST], [WEST, EAST]] as [XZ, XZ][]) {
        const dx = toward[0] - p[0], dz = toward[1] - p[1], L = Math.hypot(dx, dz);
        const c: XZ = [p[0] - (dx / L) * 1.6, p[1] - (dz / L) * 1.6];
        const g0 = h(...c) - 0.2, g1 = deckY + TRUSS_H + 0.6;
        for (const [ox, oz] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) post(steel, [c[0] + ox, c[1] + oz], g0, g1, 0.1, STEEL);
        for (const y of [g0 + 0.3, deckY - 0.4, g1 - 0.15]) {
            beam(steel, [c[0] - 1.4, c[1] - 1.3], [c[0] + 1.4, c[1] - 1.3], y, y, 0.12, 0.15, STEEL);
            beam(steel, [c[0] - 1.4, c[1] + 1.3], [c[0] + 1.4, c[1] + 1.3], y, y, 0.12, 0.15, STEEL);
            beam(steel, [c[0] - 1.3, c[1] - 1.4], [c[0] - 1.3, c[1] + 1.4], y, y, 0.12, 0.15, STEEL);
            beam(steel, [c[0] + 1.3, c[1] - 1.4], [c[0] + 1.3, c[1] + 1.4], y, y, 0.12, 0.15, STEEL);
        }
        beam(steel, [c[0] - 1.5, c[1]], [c[0] + 1.5, c[1]], g1, g1, 3.0, 0.35, ROOF);
        const corners: XZ[] = [[c[0] - 1.3, c[1] - 1.3], [c[0] + 1.3, c[1] - 1.3], [c[0] + 1.3, c[1] + 1.3], [c[0] - 1.3, c[1] + 1.3]];
        for (let i = 0; i < 4; i++) {
            const a = corners[i], b = corners[(i + 1) % 4];
            glass.quad([a[0], g0, a[1]], [b[0], g0, b[1]], [b[0], g1, b[1]], [a[0], g1, a[1]], STEEL);
        }
        beam(walk, [c[0] - 1.3, c[1]], [c[0] + 1.3, c[1]], g0, g0, 2.6, g1 - g0, STEEL); // solid shaft
    }

    // ---- assemble ---------------------------------------------------------------------------
    const root = new Group();
    root.name = 'footbridge';
    const mats = [
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.6 }),
        new MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
        new MeshStandardMaterial({ color: '#9fb4bf', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, side: DoubleSide, depthWrite: false }),
    ];
    const geos = [steel.geometry(), deck.geometry(), glass.geometry()];
    geos.forEach((g, i) => {
        const m = new Mesh(g, mats[i]);
        m.castShadow = i < 2;
        m.receiveShadow = true;
        root.add(m);
    });
    const col = walk.trimesh();

    ctx.onUnmounted(() => { geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); });
    return () => (
        <group>
            <primitive object={root} />
            <Collider shape="trimesh" args={[col.vertices, col.indices]} />
        </group>
    );
});
