// Lokstallarna's furniture: the stage, the lounge, booths, high tables and stools, the round bar
// Vändskivan with its bottles and hood of light, shuffleboard, the old steam engine (layout.ts),
// and the smaller things round them (decor.ts).
// Loaded only when the player comes near the roundhouse (building.tsx): from the rest of the town
// nobody sees it, so nobody pays for it. Its collider is the building's, always there.
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, type Material } from 'three';
import { bakeLamps, MeshBuilder } from '@elmhood/town-kit';
import { environment } from '../../../../../apps/client/src/sky/environment.ts';
import type { Ring, XZ } from './ring.ts';
import { BAR, layout, type Piece } from './layout.ts';
import { annulus, box, drum, framed, rod } from './kit.ts';
import { neonLamps, neonWash } from './wash.ts';
import { C, neonCol, tuber, type Tube } from './palette.ts';
import { drawDecor, drawThing, onTable, type Decor } from './decor.ts';

/** The furniture's meshes: what the hall's neon lights (wash.ts; unlit by the sky), and in the shell's materials neon tubes and their glow;
 *  and the neon's light on the hall itself. */
export type Interior = { meshes: Mesh[]; dispose(): void };

/** The furniture, a part at a time: it yields between them (building.tsx runs one a step, world/slots.ts). */
export function* interiorParts(r: Ring, mats: { neon: Material; halo: Material }): Generator<void, Interior, void> {
    const m = new MeshBuilder(), neon = new MeshBuilder(), halo = new MeshBuilder(), tube = tuber(neon, halo);
    const decor: Decor = { m, neon, halo, tube };
    let n = 0;
    for (const p of layout(r).pieces) {
        if (++n % 12 === 0) yield;
        if (drawThing(decor, p, r.y0)) continue;
        drawPiece(m, neon, tube, p, r.y0);
        if (p.kind === 'hitable' || p.kind === 'lowtable') onTable(decor, p, r.y0);
    }
    yield;
    drawDecor(decor, r);
    yield;
    const { skin, light } = yield* neonWash(r), washMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false });
    const bodyMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const parts: [MeshBuilder, Material, string][] = [[m, bodyMat, 'lokstallarna-inside'], [neon, mats.neon, 'neon-inside'], [halo, mats.halo, 'neon-glow-inside']];
    // (the floor and the roof in the neon's light: a little lighter by day, for what comes in through the skylights. Drawn before the building's own)
    const skinMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), floor = new Mesh(skin, skinMat), wash = new Mesh(light, washMat);
    floor.name = 'neon-floor'; floor.renderOrder = -1;
    floor.onBeforeRender = () => { skinMat.color.setScalar(1 + 0.3 * environment.daylight); };
    wash.name = 'neon-light'; wash.renderOrder = 1;
    const meshes: Mesh[] = [floor, wash], dispose = () => { meshes.forEach((x) => x.geometry.dispose()); for (const x of [washMat, skinMat, bodyMat]) x.dispose(); };
    // stopped half way (gone, or a part threw): what was made is freed
    let whole = false;
    try {
        for (const [b, mat, name] of parts) {
            yield;
            const mesh = new Mesh(b.geometry(), mat);
            mesh.name = name;
            if (b === m) { yield; bakeLamps(mesh.geometry, neonLamps(r, false), [0.3, 0.29, 0.33]); }
            if (b === halo) mesh.renderOrder = 2;
            meshes.push(mesh);
        }
        whole = true;
    } finally {
        if (!whole) dispose();
    }
    return { meshes, dispose };
}

/** One piece of furniture (layout.ts). */
function drawPiece(m: MeshBuilder, neon: MeshBuilder, tube: Tube, p: Piece, y0: number) {
    const f: XZ = [p.fx, p.fz], yb = y0 + (p.y ?? 0), P = framed(p.x, p.z, f);
    switch (p.kind) {
        case 'stage': {
            box(m, p.x, p.z, f, p.w, p.l, y0, yb + p.h, new Color('#2a2230'));
            const a = P(-p.w / 2, p.l / 2 + 0.01, yb + p.h - 0.06), b = P(p.w / 2, p.l / 2 + 0.01, yb + p.h - 0.06);
            tube(a, b, neonCol('#ff3ea5'), 0.025);
            // two steps up at its side
            box(m, ...(([x, , z]) => [x, z] as const)(P(-p.w / 2 + 0.6, p.l / 2 + 0.35, 0)), f, 1.0, 0.35, y0, y0 + p.h / 2, new Color('#2a2230'));
            break;
        }
        case 'booth': {
            box(m, p.x, p.z, f, p.w, p.l, yb, yb + p.h, C.black);
            tube(P(-p.w / 2, p.l / 2 + 0.01, yb + 0.5), P(p.w / 2, p.l / 2 + 0.01, yb + 0.5), neonCol('#2de2e6'), 0.02);
            for (const u of [-0.6, 0.6]) { const c = P(u, -0.05, yb + p.h); rod(m, c, [c[0], c[1] + 0.03, c[2]], 0.18, new Color('#303036'), 16); }
            break;
        }
        case 'speaker': {
            box(m, p.x, p.z, f, p.w, p.l, yb, yb + p.h, C.black);
            for (const [y, rr] of [[0.5, 0.26], [1.3, 0.18], [1.7, 0.07]] as const) {
                const c = P(0, p.l / 2, yb + y);
                rod(m, c, P(0, p.l / 2 + 0.02, yb + y), rr, new Color('#2b2b30'), 14);
            }
            break;
        }
        case 'hitable': {
            rod(m, [p.x, y0, p.z], [p.x, y0 + 0.03, p.z], 0.25, C.steel, 12);
            rod(m, [p.x, y0, p.z], [p.x, y0 + p.h - 0.04, p.z], 0.04, C.chrome, 8);
            rod(m, [p.x, y0 + p.h - 0.04, p.z], [p.x, y0 + p.h, p.z], 0.36, C.wood, 16);
            break;
        }
        case 'stool': {
            rod(m, [p.x, y0, p.z], [p.x, y0 + 0.02, p.z], 0.2, C.steel, 10);
            rod(m, [p.x, y0, p.z], [p.x, y0 + p.h - 0.06, p.z], 0.03, C.chrome, 6);
            rod(m, [p.x, y0 + 0.3, p.z], [p.x, y0 + 0.33, p.z], 0.16, C.chrome, 10, false);
            rod(m, [p.x, y0 + p.h - 0.06, p.z], [p.x, y0 + p.h, p.z], 0.19, C.red, 12);
            break;
        }
        case 'sofa': {
            const col = new Color(p.colour ?? '#5a2a6e');
            box(m, p.x, p.z, f, p.w, p.l, y0, y0 + 0.42, col);
            const back = P(0, -p.l / 2 + 0.12, 0);
            box(m, back[0], back[2], f, p.w, 0.24, y0, y0 + p.h, col);
            for (const s of [-1, 1]) { const a = P(s * (p.w / 2 - 0.1), 0, 0); box(m, a[0], a[2], f, 0.2, p.l, y0, y0 + 0.62, col); }
            break;
        }
        case 'lowtable': box(m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h, C.wood); break;
        case 'shuffle': {
            box(m, p.x, p.z, f, p.w, p.l, y0, y0 + p.h - 0.06, C.wood);
            box(m, p.x, p.z, f, p.w - 0.12, p.l - 0.12, y0 + p.h - 0.06, y0 + p.h, new Color('#d9c9a0'));
            break;
        }
        case 'bar': drawBar(m, neon, tube, p.x, p.z, y0); break;
        case 'loco': drawLoco(m, neon, p, y0); break;
    }
}

/** Vändskivan: a round counter, the bottles in the middle, a ring of light over it. */
function drawBar(m: MeshBuilder, neon: MeshBuilder, tube: Tube, x: number, z: number, y0: number) {
    const R = BAR.r, top = y0 + BAR.top;
    drum(m, x, z, R - 0.08, y0, top - 0.06, new Color('#3b1f2b'), 40);
    annulus(m, x, z, top, R - 0.75, R + 0.12, new Color('#1d1b22'), 40);
    annulus(m, x, z, top - 0.06, R - 0.75, R + 0.12, new Color('#1d1b22'), 40, false);
    drum(m, x, z, R + 0.12, top - 0.06, top, new Color('#1d1b22'), 40);
    drum(m, x, z, R - 0.75, y0, top, new Color('#2a2228'), 40, false);
    // light under the counter's lip
    for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2, b = ((i + 1) / 40) * Math.PI * 2, rr = R - 0.02;
        rod(neon, [x + Math.cos(a) * rr, top - 0.1, z + Math.sin(a) * rr], [x + Math.cos(b) * rr, top - 0.1, z + Math.sin(b) * rr], 0.02, neonCol('#ffc845'), 5, false);
    }
    // the back bar: a column with shelves of bottles
    drum(m, x, z, 0.75, y0, y0 + 2.6, new Color('#22202a'), 24);
    annulus(m, x, z, y0 + 2.6, 0, 0.75, new Color('#22202a'), 24);
    const bottle = ['#3dff9b', '#ffc845', '#ff6b3d', '#2de2e6', '#9b7bff', '#ff3ea5'];
    for (const [y, rr] of [[1.25, 0.95], [1.75, 0.92], [2.25, 0.9]] as const) {
        annulus(m, x, z, y0 + y, 0.75, rr + 0.12, new Color('#5b4636'), 24);
        for (let i = 0; i < 18; i++) {
            const a = (i / 18) * Math.PI * 2 + y, bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr;
            rod(neon, [bx, y0 + y, bz], [bx, y0 + y + 0.26, bz], 0.035, neonCol(bottle[(i + Math.round(y * 4)) % bottle.length]!).multiplyScalar(0.8), 5);
        }
    }
    // the hood: a ring of pink light hung over the counter
    for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2, b = ((i + 1) / 40) * Math.PI * 2;
        tube([x + Math.cos(a) * R, y0 + 3.4, z + Math.sin(a) * R], [x + Math.cos(b) * R, y0 + 3.4, z + Math.sin(b) * R], neonCol('#ff3ea5'), 0.04);
    }
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.4; rod(m, [x + Math.cos(a) * R, y0 + 3.4, z + Math.sin(a) * R], [x + Math.cos(a) * R * 0.9, y0 + 5.6, z + Math.sin(a) * R * 0.9], 0.012, C.steel, 4, false); }
}

/** The old steam engine: frame, six red driving wheels, boiler, smokebox, chimney, dome, cab. */
function drawLoco(m: MeshBuilder, neon: MeshBuilder, p: Piece, y0: number) {
    const f: XZ = [p.fx, p.fz], P = framed(p.x, p.z, f), y = y0 + 0.15;
    const L = p.l / 2;
    // the frame and the buffer beams
    box(m, p.x, p.z, f, 1.9, p.l - 0.6, y + 0.85, y + 1.25, C.black);
    for (const s of [-1, 1]) { const c = P(0, s * (L - 0.15), 0); box(m, c[0], c[2], f, 2.6, 0.3, y + 0.75, y + 1.35, C.red); for (const u of [-0.8, 0.8]) rod(m, P(u, s * (L - 0.05), y + 1.05), P(u, s * (L + 0.3), y + 1.05), 0.17, C.black, 10); }
    // the driving wheels, three each side, and the coupling rods
    for (const s of [-1, 1]) for (const v of [-1.6, 0, 1.6]) {
        const c = P(s * 0.75, v + 0.6, y + 0.8);
        rod(m, c, P(s * 0.88, v + 0.6, y + 0.8), 0.78, C.red, 18);
        rod(m, P(s * 0.88, v + 0.6, y + 0.8), P(s * 0.92, v + 0.6, y + 0.8), 0.2, C.black, 10);
    }
    for (const s of [-1, 1]) { const a = P(s * 0.95, -1.0, y + 0.6), b = P(s * 0.95, 2.2, y + 0.6); rod(m, a, b, 0.05, C.chrome, 6); }
    // pony wheels in front
    for (const s of [-1, 1]) rod(m, P(s * 0.72, -3.1, y + 0.45), P(s * 0.84, -3.1, y + 0.45), 0.45, C.red, 14);
    // boiler, smokebox, chimney, dome, sand box
    const by = y + 2.15;
    rod(m, P(0, -3.6, by), P(0, 1.6, by), 0.82, C.green, 20);
    rod(m, P(0, -4.2, by), P(0, -3.6, by), 0.86, C.black, 20);
    rod(m, P(0, -3.9, by + 0.6), P(0, -3.9, by + 1.6), 0.24, C.black, 12);
    rod(m, P(0, -3.9, by + 1.5), P(0, -3.9, by + 1.7), 0.32, C.black, 12);
    rod(m, P(0, -1.4, by + 0.6), P(0, -1.4, by + 1.15), 0.32, new Color('#b08a3a'), 12);
    rod(m, P(0, 0.4, by + 0.6), P(0, 0.4, by + 1.0), 0.26, C.green, 12);
    // the cab, its roof, its windows (lit amber from inside)
    const cab = P(0, 2.9, 0);
    box(m, cab[0], cab[2], f, 2.5, 2.4, y + 1.25, y + 3.4, C.green);
    box(m, cab[0], cab[2], f, 2.8, 2.9, y + 3.4, y + 3.55, C.black);
    for (const s of [-1, 1]) {
        const a = P(s * 1.26, 2.4, y + 2.3), b = P(s * 1.26, 3.4, y + 2.3);
        rod(neon, a, b, 0.02, neonCol('#ffc845'), 4, false);
    }
    // a number plate
    box(m, ...(([x, , z]) => [x, z] as const)(P(0, -4.23, 0)), f, 0.7, 0.04, by - 0.1, by + 0.15, new Color('#b08a3a'));
    // a rope round it on posts
    const corners: [number, number][] = [[-2.2, -L - 0.9], [2.2, -L - 0.9], [2.2, L + 0.5], [-2.2, L + 0.5]];
    for (let i = 0; i < 4; i++) {
        const [u0, v0] = corners[i]!, [u1, v1] = corners[(i + 1) % 4]!;
        rod(m, P(u0, v0, y0), P(u0, v0, y0 + 0.95), 0.04, new Color('#b08a3a'), 8);
        const steps = 6;
        for (let j = 0; j < steps; j++) {
            const t0 = j / steps, t1 = (j + 1) / steps, sag = (t: number) => 0.18 * Math.sin(Math.PI * t);
            rod(m, P(u0 + (u1 - u0) * t0, v0 + (v1 - v0) * t0, y0 + 0.9 - sag(t0)), P(u0 + (u1 - u0) * t1, v0 + (v1 - v0) * t1, y0 + 0.9 - sag(t1)), 0.018, new Color('#7a1d2a'), 5, false);
        }
    }
}
