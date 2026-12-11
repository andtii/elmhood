// Vattentornet, Älmhult's water tower: a white shaft of 24 sides, a ring of windows under the
// painted band, an open ring of posts above it, masts and aerials on the roof. Sizes in refs.md.
// Seen from all over town, so a landmark (AGENTS.md section 6); what is solid of it is in tile.tsx.
import { BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { CladWall, LocalFrame, MeshBuilder, bar, createBuildingMaterial, frameBox, glaze, lathe } from '@elmhood/town-kit';
import type { Landmark } from '../../../apps/client/src/world/landmark.ts';

/** Its middle (world) and the ground there; the ground before the door, over that. */
export const TOWER = { x: 705.9, y: 151.2, z: 111.4 };
const DOORSTEP = 0.3;

const SIDES = 24, STEP = (Math.PI * 2) / SIDES, DEG = Math.PI / 180;
/** Which way one of the shaft's edges points (from x towards z): the middle of one of the band's figures too. */
const EDGE = -73.65 * DEG;
/** Radii (m), and heights above the ground in the middle. */
const R = 7.6, BAND_R = 8.6;
const SILL = 36.3, SOFFIT = 38.8, BAND_TOP = 46.4, RIM = 49.25, ROOF = 49.65, LATTICE = 59.5, TIP = 65;
/** The figure on the band, painted so many times round it. */
const FIGURES = 8;

const WHITE = new Color('#f1f2ea'), SEAM = new Color('#dfe1d8'), POST = new Color('#eff0e8'), PANEL = new Color('#c9cdd0'), FRAME = new Color('#a9adad'), UNDER = new Color('#a6a89f'), INNER = new Color('#8f9290');
const ROOFING = new Color('#5d6062'), GALV = new Color('#9ea4a7'), AERIAL = new Color('#e4e5e2'), DOOR = new Color('#7f868a'), CASING = new Color('#b4b8b6');

/** Every side's wall at radius `r`, from side 0 (starting at EDGE) round; `at` is the direction it faces (radians). */
function sides(m: MeshBuilder, f: LocalFrame, r: number): { w: CladWall; at: number }[] {
    return Array.from({ length: SIDES }, (_, i) => {
        const a0 = EDGE + i * STEP, a1 = a0 + STEP, at = (a0 + a1) / 2;
        // its left end, seen from outside, is the one further round
        const u = r * Math.cos(a1), v = r * Math.sin(a1), nu = Math.cos(at), nv = Math.sin(at);
        return { w: new CladWall(m, f, u, v, nv, -nu, nu, nv, 2 * r * Math.sin(STEP / 2)), at };
    });
}
/** The side facing nearest to `deg` degrees. */
const facing = (all: ReturnType<typeof sides>, deg: number) => all.reduce((p, q) => (Math.cos(q.at - deg * DEG) > Math.cos(p.at - deg * DEG) ? q : p)).w;

/** All of it but the band. */
function body(y: number) {
    const m = new MeshBuilder(), f = new LocalFrame(TOWER.x, TOWER.z, 0, y);

    // ---- the shaft, down into the slope
    const shaft = sides(m, f, R);
    for (const { w } of shaft) {
        w.plain(0, w.len, -4, SILL, WHITE);
        w.block(-0.04, 0.04, -4, SILL, -0.02, 0.025, SEAM);
    }
    {
        // the door the drive comes up to, three slits beside it, and three more round towards the west
        const w = facing(shaft, -21), a = w.len / 2, g = DOORSTEP;
        w.door(a, g, 1.15, 2.2, { colour: DOOR, casing: CASING, casingW: 0.07, glazed: 0.45, crown: false });
        w.block(a - 0.9, a + 0.9, g - 1, g, -0.1, 0.9, UNDER);
        w.block(0.16, 0.34, g + 2.1, g + 2.36, 0, 0.14, AERIAL);
        const slits = (s: CladWall, up: number) => { for (const d of [-0.5, 0, 0.5]) glaze(s, s.len / 2 + d, up, 0.22, 1.15, { frame: FRAME, depth: 0.1, fw: 0.02, seed: 0.91 }); };
        slits(facing(shaft, -36), g + 1.1);
        slits(facing(shaft, -126), g + 1.3);
        const vents = facing(shaft, -96);
        for (const [d, size] of [[-0.35, 0.2], [0.5, 0.32]]) vents.block(w.len / 2 + d - size / 2, w.len / 2 + d + size / 2, g + 2.6, g + 2.6 + size, 0, 0.03, INNER);
    }
    for (const { w } of shaft) w.done();

    // ---- the ring of windows under the band: a light panel and dark glass between white pillars
    lathe(m, f, 0, 0, [[R + 0.12, SILL - 0.1], [R + 0.12, SILL + 0.06], [R - 0.3, SILL + 0.06]], POST, SIDES * 2);
    for (const [i, { w }] of sides(m, f, R - 0.3).entries()) {
        w.rect(0, w.len, SILL, SILL + 1.15, 0, PANEL);
        glaze(w, w.len / 2, SILL + 1.15, w.len, SOFFIT - SILL - 1.15, { frame: FRAME, depth: 0.08, fw: 0.05, seed: (i * 0.381) % 1 });
        w.block(-0.15, 0.15, SILL, SOFFIT, -0.1, 0.24, POST);
    }
    lathe(m, f, 0, 0, [[R - 0.5, SOFFIT + 0.02], [BAND_R + 0.03, SOFFIT], [BAND_R + 0.03, SOFFIT + 0.08]], UNDER, SIDES * 2);

    // ---- above the band: the ledge, the open ring of posts with its windows behind, the roof
    lathe(m, f, 0, 0, [[BAND_R + 0.03, BAND_TOP - 0.06], [BAND_R + 0.03, BAND_TOP + 0.05], [R - 0.75, BAND_TOP + 0.05]], POST, SIDES * 2);
    for (const [i, { w }] of sides(m, f, R - 0.65).entries()) {
        w.rect(0, w.len, BAND_TOP, BAND_TOP + 0.55, 0, INNER);
        glaze(w, w.len / 2, BAND_TOP + 0.55, w.len, RIM - BAND_TOP - 0.55, { frame: FRAME, depth: 0.08, fw: 0.05, seed: (i * 0.613 + 0.2) % 1 });
    }
    for (const { w } of sides(m, f, R - 0.3)) {
        w.block(-0.13, 0.13, BAND_TOP, RIM, -0.35, 0.06, POST);
        w.block(0.13, w.len - 0.13, BAND_TOP + 0.95, BAND_TOP + 1.02, -0.04, 0.02, GALV);
    }
    lathe(m, f, 0, 0, [[R - 0.75, RIM], [R - 0.2, RIM], [R - 0.2, ROOF], [R - 0.5, ROOF], [R - 0.5, ROOF - 0.25]], POST, SIDES * 2);
    // the roofing where you walk on it: the collider (towerSolid) is flat at ROOF, and so are the
    // lift's cabin and the rack (apps/client/src/glide/site.ts), so it falls only 5 cm to the parapet
    lathe(m, f, 0, 0, [[R - 0.45, ROOF - 0.03], [0, ROOF + 0.02]], ROOFING, SIDES);

    // ---- on the roof: the lattice mast with its whip, sector aerials and dishes round the edge
    const top = ROOF - 0.2, leg = 0.55;
    const corner = (k: number): [number, number] => [leg * (k === 0 || k === 3 ? 1 : -1), leg * (k < 2 ? 1 : -1)];
    for (let k = 0; k < 4; k++) {
        const [u, v] = corner(k), [u1, v1] = corner((k + 1) % 4);
        bar(m, f.P(u, v, top), f.P(u, v, LATTICE), 0.07, GALV, 4);
        for (let q = top, n = 0; q < LATTICE - 0.5; q += 1.5, n++) {
            bar(m, f.P(u, v, q), f.P(u1, v1, q), 0.04, GALV, 3);
            bar(m, n % 2 ? f.P(u, v, q) : f.P(u1, v1, q), n % 2 ? f.P(u1, v1, Math.min(LATTICE, q + 1.5)) : f.P(u, v, Math.min(LATTICE, q + 1.5)), 0.035, GALV, 3);
        }
        bar(m, f.P(u, v, LATTICE), f.P(u1, v1, LATTICE), 0.04, GALV, 3);
    }
    bar(m, f.P(0.55, 0.55, LATTICE - 2), f.P(0.55, 0.55, TIP), 0.06, GALV, 5);
    for (const [u, v, q] of [[-0.9, 0.3, 57.6], [0.4, -0.95, 58.6], [0.9, 0.6, 56.2]]) lathe(m, f, u, v, [[0.02, q - 0.32], [0.3, q - 0.15], [0.3, q + 0.15], [0.02, q + 0.32]], AERIAL, 8);
    for (const [deg, r, h, kind] of [[-25.8, 6.6, 2.9, 'sector'], [-37.8, 6.6, 3.2, 'dish'], [-34, 6.4, 2.4, 'sector'], [-75.8, 2.2, 5.4, 'sector'], [-92.8, 6.6, 2.4, 'box'], [-103.8, 6.6, 2.2, 'sector'], [-112.8, 6.6, 2, 'dish'], [75, 6.6, 2.9, 'sector'], [118, 6.8, 2.6, 'box'], [160, 6.6, 2.9, 'sector'], [-165, 6.6, 2.5, 'dish']] as const) {
        const u = r * Math.cos(deg * DEG), v = r * Math.sin(deg * DEG), g = new LocalFrame(TOWER.x + u, TOWER.z + v, deg * DEG, y);
        bar(m, g.P(0, 0, top), g.P(0, 0, top + h), 0.06, GALV, 5);
        if (kind === 'sector') frameBox(m, g, 0.06, 0.24, -0.17, 0.17, top + h - 2.1, top + h + 0.05, AERIAL);
        else if (kind === 'box') frameBox(m, g, -0.15, 0.2, -0.2, 0.2, top + h - 0.6, top + h, INNER);
        else {
            const face = new LocalFrame(...(([x, , z]) => [x, z] as const)(g.P(0.2, 0, 0)), deg * DEG, y);
            for (let k = 0; k < 10; k++) {
                const p = (t: number, o: number) => face.P(o, 0.42 * Math.cos(t), top + h - 0.3 + 0.42 * Math.sin(t)), t0 = (k / 10) * Math.PI * 2, t1 = ((k + 1) / 10) * Math.PI * 2;
                m.tri(p(t0, 0.12), p(t1, 0.12), face.P(0, 0, top + h - 0.3), AERIAL, face.N(1, 0, 0));
                m.tri(p(t0, 0.12), p(t1, 0.12), face.P(-0.12, 0, top + h - 0.3), AERIAL, face.N(-1, 0, 0));
            }
        }
    }
    return m;
}

/** What is solid of it: the shaft, the band and the roof. */
export function towerSolid(m: MeshBuilder) {
    lathe(m, new LocalFrame(TOWER.x, TOWER.z, 0, TOWER.y), 0, 0, [[R, -4], [R, SOFFIT], [BAND_R, SOFFIT], [BAND_R, BAND_TOP], [R - 0.2, BAND_TOP], [R - 0.2, ROOF], [0, ROOF]], WHITE, SIDES);
}

/** The band's strip, its picture repeating round it: across a figure, left to right as seen, is 0..1. */
function bandStrip(y: number) {
    const N = SIDES * 4, pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let i = 0; i <= N; i++) {
        const t = (i / N) * Math.PI * 2, a = EDGE - t, c = Math.cos(a), s = Math.sin(a);
        for (const [h, v] of [[SOFFIT, 0], [BAND_TOP, 1]]) {
            pos.push(TOWER.x + BAND_R * c, y + h, TOWER.z + BAND_R * s);
            nor.push(c, 0, s);
            uv.push(0.5 + (t / (Math.PI * 2)) * FIGURES, v);
        }
        if (i < N) { const b = i * 2; idx.push(b, b + 2, b + 3, b, b + 3, b + 1); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    return geo;
}

/** One figure of the band (drawn by hand, our own): blue, arms and legs spread, over an orange sun on yellow. */
function paint(c: CanvasRenderingContext2D, W: number, H: number) {
    const X = (u: number) => (u + 0.5) * W, Y = (v: number) => (1 - v) * H;
    const at = (...q: number[]) => q.map((n, i) => (i % 2 ? Y(n) : X(n))) as [number, number, number, number, number, number];
    const shape = (col: string, from: [number, number], ...to: number[][]) => {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(X(from[0]), Y(from[1]));
        for (const q of to) { if (q.length === 6) c.bezierCurveTo(...at(...q)); else c.lineTo(X(q[0]), Y(q[1])); }
        c.fill();
    };
    const round = (col: string, u: number, v: number, r: number) => { c.fillStyle = col; c.beginPath(); c.arc(X(u), Y(v), r * W, 0, Math.PI * 2); c.fill(); };
    const YELLOW = '#dfab45', SUN = '#cc6a3c', BLUE = '#3f86dc', GREEN = '#7cc4ae';
    c.fillStyle = YELLOW;
    c.fillRect(0, 0, W, H);
    round(SUN, -0.02, 0.57, 0.33);
    for (const s of [-1, 1]) shape(BLUE, [s * 0.35, 1.02], [s * 0.31, 0.8, s * 0.2, 0.66, s * 0.04, 0.62], [s * 0.02, 0.46], [s * 0.22, 0.52, s * 0.42, 0.7, s * 0.5, 0.94], [s * 0.52, 1.02]);   // arms
    shape(BLUE, [-0.02, 1.02], [-0.02, 0.85, -0.08, 0.7, -0.13, 0.56], [0.13, 0.56], [0.1, 0.7, 0.05, 0.85, 0.055, 1.02]);   // the head, up to the rim
    shape(BLUE, [-0.13, 0.6], [-0.1, 0.5, -0.1, 0.46, -0.13, 0.42], [-0.26, 0.36, -0.44, 0.24, -0.53, -0.02], [-0.3, -0.02], [-0.29, 0.1, -0.22, 0.16, -0.16, 0.17], [-0.12, 0.17, -0.1, 0.1, -0.095, -0.02], [0.32, -0.02], [0.28, 0.2, 0.2, 0.32, 0.12, 0.42], [0.1, 0.46, 0.1, 0.5, 0.13, 0.6]);   // body and legs
    c.save();
    c.beginPath(); c.rect(X(-0.3), Y(0.17), W * 0.2, H); c.clip();
    shape(SUN, [-0.29, -0.02], [-0.29, 0.1, -0.22, 0.16, -0.17, 0.165], [-0.12, 0.165, -0.1, 0.1, -0.1, -0.02]);
    round(YELLOW, -0.21, -0.02, 0.085);
    c.restore();
    c.strokeStyle = GREEN; c.lineWidth = W * 0.022; c.lineCap = 'round';
    c.beginPath(); c.moveTo(X(0.335), Y(0.33)); c.quadraticCurveTo(X(0.33), Y(0.23), X(0.275), Y(0.17)); c.stroke();
    // the cladding's folds
    const FOLDS = 16, w = W / FOLDS;
    for (let i = 0; i < FOLDS; i++) {
        c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(i * w, 0, w * 0.1, H);
        c.fillStyle = 'rgba(0,0,0,0.07)'; c.fillRect(i * w + w * 0.1, 0, w * 0.3, H);
        c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(i * w + w * 0.6, 0, w * 0.2, H);
    }
}

function build() {
    const y = TOWER.y, geo = body(y).geometry(), mat = createBuildingMaterial();
    const mesh = new Mesh(geo, mat);
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 576;
    paint(canvas.getContext('2d')!, canvas.width, canvas.height);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.wrapS = RepeatWrapping;
    tex.anisotropy = 4;
    const bandGeo = bandStrip(y), bandMat = new MeshStandardMaterial({ map: tex, roughness: 0.7 });
    // sampled sharper than it should be: from across town the colours would run together into grey
    bandMat.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', 'float far = 0.0;\n#ifdef USE_FOG\nfar = smoothstep( 150.0, 600.0, vFogDepth );\n#endif\ndiffuseColor *= texture2D( map, vMapUv, -2.4 * far );'); };
    const band = new Mesh(bandGeo, bandMat);
    mesh.castShadow = mesh.receiveShadow = band.castShadow = band.receiveShadow = true;
    const object = new Group();
    object.name = 'vattentornet';
    object.add(mesh, band);
    return { object, dispose() { for (const d of [geo, mat, bandGeo, bandMat, tex]) d.dispose(); } };
}

export const landmark: Landmark = { ...TOWER, build };
