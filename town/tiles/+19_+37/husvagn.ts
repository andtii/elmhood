// A caravan on a lawn: a white Swedish touring caravan (one axle, a drawbar with a jockey wheel and
// a gas box, corner steadies down to the grass), its door towards the house. After dark its windows
// glow warm, a string of small bulbs hangs along the door side and a lantern hangs by the door; by
// day all of that is off. The light on the grass round it is the town's lamp map (sky/lamps.ts:
// lamps are not light sources), and both it and the glow follow the same night value (lampMap.w).
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D } from 'three';
import { LocalFrame, MeshBuilder, frameBox, type V3 } from '@elmhood/town-kit';
import { addLamps, removeLamps, type Lamp } from '../../../apps/client/src/sky/lamps.ts';
import { lampMap } from '../../../apps/client/src/sky/worldShading.ts';

type H = (x: number, z: number) => number;

/** Where it stands: its middle (world x, z) and the way its front (the drawbar) points (radians,
 *  as LocalFrame: u along the caravan, v across it; `door` is the side of v the door is on). */
export type CaravanAt = { x: number; z: number; angle: number; door: 1 | -1 };

const WHITE = new Color('#eceee9'), SKIRT = new Color('#8a8f93'), STRIPE = new Color('#3b4b61'), ROOF = new Color('#d9dbd6');
const GLASS = new Color('#2a3036'), FRAME = new Color('#1d2125'), TYRE = new Color('#1b1c1d'), RIM = new Color('#a9adb0');
const STEEL = new Color('#4d5357'), GASBOX = new Color('#c9ccc8'), REDLIGHT = new Color('#8e1f1c'), AMBER = new Color('#c77a1c');
const STEP = new Color('#6b6e70'), WIRE = new Color('#2a2b2a'), BULB = new Color('#b9ad8a'), LANTERN = new Color('#202325');
/** Warm room light behind the curtains, and the bulbs' glow (added, as bright as the night is dark). */
const ROOM = new Color('#ff9a45'), ROOM_LOW = new Color('#c8642a'), WARM = new Color('#ffc36a'), FLAME = new Color('#ffb04a');

/** The body's side outline (u along, y up over the floor line): a sloping nose at the front (+u). */
const SIDE: [number, number][] = [[-3.1, 0], [2.7, 0], [3.1, 0.5], [3.1, 1.85], [2.85, 2.1], [-2.9, 2.1], [-3.1, 1.9]];
const HALF = 1.15;
/** How high the body's floor line stands over the grass at its highest corner (m). */
const CLEAR = 0.3;

export function buildCaravan(key: string, at: CaravanAt, h: H) {
    const ang = at.angle, d = at.door;
    // the floor line: level, over the highest ground under the body
    let top = -Infinity;
    const f0 = new LocalFrame(at.x, at.z, ang, 0);
    for (const u of [-3.1, 0, 3.1]) for (const v of [-HALF, 0, HALF]) { const [x, , z] = f0.P(u, v, 0); top = Math.max(top, h(x, z)); }
    const f = new LocalFrame(at.x, at.z, ang, top + CLEAR);
    const gy = (u: number, v: number) => { const [x, , z] = f.P(u, v, 0); return h(x, z) - f.base; };   // the ground, in the frame

    const m = new MeshBuilder(), glow = new MeshBuilder(), solid = new MeshBuilder(), lamps: Lamp[] = [];
    const P = f.P, N = f.N;

    // --- the body: the side outline, both sides, and the faces round its edge
    for (const s of [-1, 1]) {
        const c = SIDE.map(([u, y]) => P(u, s * HALF, y));
        for (let i = 1; i < c.length - 1; i++) m.tri(c[0]!, c[i]!, c[i + 1]!, WHITE, N(0, s, 0));
    }
    for (let i = 0; i < SIDE.length; i++) {
        const [u0, y0] = SIDE[i]!, [u1, y1] = SIDE[(i + 1) % SIDE.length]!;
        const nu = y1 - y0, ny = -(u1 - u0), out = N(nu, 0, ny);   // the outline goes round counter-clockwise in (u, y)
        const col = ny < -0.5 ? STEEL : Math.abs(ny) > 0.9 && y0 > 1 ? ROOF : WHITE;
        m.quad(P(u0, -HALF, y0), P(u1, -HALF, y1), P(u1, HALF, y1), P(u0, HALF, y0), col, out);
    }
    const o = 0.006;   // what lies on a face stands this far off it
    for (const s of [-1, 1]) {
        const v = s * (HALF + o), n = N(0, s, 0);
        m.quad(P(-3.1, v, 0), P(2.7, v, 0), P(2.7, v, 0.22), P(-3.1, v, 0.22), SKIRT, n);                 // the skirt
        m.quad(P(-3.1, v, 0.62), P(2.95, v, 0.62), P(2.95, v, 0.7), P(-3.1, v, 0.7), STRIPE, n);          // the stripe
        m.quad(P(-3.1, v, 1.92), P(2.85, v, 1.92), P(2.85, v, 1.95), P(-3.1, v, 1.95), STRIPE, n);        // the awning rail
    }
    // roof: a hatch and a vent
    frameBox(m, f, -0.9, -0.2, -0.35, 0.35, 2.1, 2.2, ROOF);
    frameBox(m, f, -0.85, -0.25, -0.3, 0.3, 2.2, 2.23, GLASS);
    frameBox(m, f, 1.4, 1.65, -0.12, 0.12, 2.1, 2.2, WHITE);

    // --- windows: dark glass in a black frame, and behind it the room's warm light at night
    const sideWindow = (s: number, u0: number, u1: number, y0: number, y1: number) => {
        const v = s * (HALF + o), n = N(0, s, 0);
        m.quad(P(u0 - 0.05, v, y0 - 0.05), P(u1 + 0.05, v, y0 - 0.05), P(u1 + 0.05, v, y1 + 0.05), P(u0 - 0.05, v, y1 + 0.05), FRAME, n);
        const g = s * (HALF + 2 * o);
        m.quad(P(u0, g, y0), P(u1, g, y0), P(u1, g, y1), P(u0, g, y1), GLASS, n);
        const l = s * (HALF + 3 * o), ym = y0 + (y1 - y0) * 0.35;
        glow.quad(P(u0, l, y0), P(u1, l, y0), P(u1, l, ym), P(u0, l, ym), ROOM_LOW, n);
        glow.quad(P(u0, l, ym), P(u1, l, ym), P(u1, l, y1), P(u0, l, y1), ROOM, n);
        // the light that falls out of it onto the grass
        const [x, yy, z] = P((u0 + u1) / 2, s * (HALF + 0.6), y0);
        lamps.push({ x, y: yy, z, r: 3.2, k: 0.12 });
    };
    const DOOR_U0 = -0.75, DOOR_U1 = -0.1;
    sideWindow(d, -2.55, -1.35, 0.95, 1.55);
    sideWindow(d, 0.55, 2.2, 0.95, 1.55);
    sideWindow(-d, -2.4, -1.1, 0.95, 1.55);
    sideWindow(-d, 0.3, 1.75, 0.95, 1.55);
    {   // the front window, under the roof's edge
        const u = 3.1 + o, n = N(1, 0, 0);
        m.quad(P(u, -0.85, 1.05), P(u, 0.85, 1.05), P(u, 0.85, 1.65), P(u, -0.85, 1.65), FRAME, n);
        m.quad(P(u + o, -0.8, 1.1), P(u + o, 0.8, 1.1), P(u + o, 0.8, 1.6), P(u + o, -0.8, 1.6), GLASS, n);
        glow.quad(P(u + 2 * o, -0.8, 1.1), P(u + 2 * o, 0.8, 1.1), P(u + 2 * o, 0.8, 1.6), P(u + 2 * o, -0.8, 1.6), ROOM_LOW, n);
    }
    {   // the back: a small window, the lights and the number plate's place
        const u = -3.1 - o, n = N(-1, 0, 0);
        m.quad(P(u, -0.55, 1.2), P(u, 0.55, 1.2), P(u, 0.55, 1.65), P(u, -0.55, 1.65), FRAME, n);
        m.quad(P(u - o, -0.5, 1.25), P(u - o, 0.5, 1.25), P(u - o, 0.5, 1.6), P(u - o, -0.5, 1.6), GLASS, n);
        glow.quad(P(u - 2 * o, -0.5, 1.25), P(u - 2 * o, 0.5, 1.25), P(u - 2 * o, 0.5, 1.6), P(u - 2 * o, -0.5, 1.6), ROOM_LOW, n);
        for (const s of [-1, 1]) {
            m.quad(P(u, s * 0.75, 0.3), P(u, s * 1.05, 0.3), P(u, s * 1.05, 0.48), P(u, s * 0.75, 0.48), REDLIGHT, n);
            m.quad(P(u, s * 0.75, 0.48), P(u, s * 1.05, 0.48), P(u, s * 1.05, 0.54), P(u, s * 0.75, 0.54), AMBER, n);
        }
        m.quad(P(u, -0.26, 0.28), P(u, 0.26, 0.28), P(u, 0.26, 0.4), P(u, -0.26, 0.4), WHITE, n);
    }
    {   // the door, with its own small window and a handle; a step on the grass before it
        const v = d * (HALF + 2 * o), n = N(0, d, 0);
        m.quad(P(DOOR_U0, v, 0.05), P(DOOR_U1, v, 0.05), P(DOOR_U1, v, 1.85), P(DOOR_U0, v, 1.85), WHITE, n);
        const e = d * (HALF + 3 * o);
        for (const [a, b, y0, y1] of [[DOOR_U0, DOOR_U0 + 0.03, 0.05, 1.85], [DOOR_U1 - 0.03, DOOR_U1, 0.05, 1.85], [DOOR_U0, DOOR_U1, 1.82, 1.85], [DOOR_U0, DOOR_U1, 0.05, 0.08]] as const)
            m.quad(P(a, e, y0), P(b, e, y0), P(b, e, y1), P(a, e, y1), STEEL, n);
        m.quad(P(DOOR_U0 + 0.12, e, 1.25), P(DOOR_U1 - 0.12, e, 1.25), P(DOOR_U1 - 0.12, e, 1.7), P(DOOR_U0 + 0.12, e, 1.7), GLASS, n);
        glow.quad(P(DOOR_U0 + 0.12, d * (HALF + 4 * o), 1.25), P(DOOR_U1 - 0.12, d * (HALF + 4 * o), 1.25), P(DOOR_U1 - 0.12, d * (HALF + 4 * o), 1.7), P(DOOR_U0 + 0.12, d * (HALF + 4 * o), 1.7), ROOM, n);
        frameBox(m, f, DOOR_U1 - 0.14, DOOR_U1 - 0.06, d > 0 ? HALF : -HALF - 0.04, d > 0 ? HALF + 0.04 : -HALF, 0.95, 0.98, STEEL);
        const su0 = DOOR_U0 - 0.05, su1 = DOOR_U1 + 0.05, v0 = d > 0 ? HALF + 0.08 : -HALF - 0.45, v1 = d > 0 ? HALF + 0.45 : -HALF - 0.08;
        const g = Math.min(gy((su0 + su1) / 2, (v0 + v1) / 2), -0.05);
        frameBox(m, f, su0, su1, v0, v1, g - 0.05, g + CLEAR * 0.55, STEP);
        frameBox(solid, f, su0, su1, v0, v1, g - 0.05, g + CLEAR * 0.55, STEP);
    }

    // --- the wheels, one axle a little ahead of the middle, in arches in the skirt
    const AXLE = 0.25, R = 0.3;
    for (const s of [-1, 1]) {
        const vc = s * (HALF - 0.12), cy = gy(AXLE, vc) + R;
        wheel(m, f, AXLE, vc, s, cy, R);
        frameBox(m, f, AXLE - 0.42, AXLE + 0.42, s > 0 ? HALF : -HALF - 0.02, s > 0 ? HALF + 0.02 : -HALF, R + cy + 0.02, R + cy + 0.07, SKIRT);
    }
    frameBox(m, f, AXLE - 0.05, AXLE + 0.05, -HALF + 0.2, HALF - 0.2, gy(AXLE, 0) + R - 0.05, 0, STEEL);
    // the chassis rails and the corner steadies down to the grass
    for (const s of [-1, 1]) frameBox(m, f, -2.9, 3.1, s * 0.7 - 0.04, s * 0.7 + 0.04, -0.12, 0, STEEL);
    for (const u of [-2.75, 2.5]) for (const s of [-1, 1]) {
        const v = s * 0.72, g = gy(u, v);
        frameBox(m, f, u - 0.03, u + 0.03, v - 0.03, v + 0.03, g, -0.1, STEEL);
        frameBox(m, f, u - 0.09, u + 0.09, v - 0.09, v + 0.09, g - 0.02, g + 0.03, STEEL);
    }

    // --- the drawbar: an A-frame to the coupling, the gas box on it, the jockey wheel down
    const tip = 4.55, by = 0.05;
    for (const s of [-1, 1]) {
        const a = P(2.9, s * 0.7, by), b = P(tip - 0.25, s * 0.05, by);
        bar(m, a, b, 0.05, STEEL);
    }
    frameBox(m, f, tip - 0.3, tip, -0.06, 0.06, by - 0.03, by + 0.1, STEEL);
    frameBox(m, f, tip - 0.08, tip + 0.06, -0.07, 0.07, by + 0.02, by + 0.14, STEEL);
    frameBox(m, f, 3.15, 3.7, -0.5, 0.5, by + 0.04, by + 0.5, GASBOX);
    frameBox(m, f, 3.1, 3.75, -0.53, 0.53, by + 0.5, by + 0.55, GASBOX);
    {
        const ju = 4.1, g = gy(ju, 0.12);
        frameBox(m, f, ju - 0.035, ju + 0.035, 0.085, 0.155, g + 0.16, by + 0.25, STEEL);
        wheelAcross(m, f, ju, 0.12, g + 0.1, 0.1);
    }

    // --- the string of lights along the door side, hanging from the awning rail in shallow loops
    {
        const v = d * (HALF + 0.05), y = 1.93, from = -2.95, to = 2.75, hooks = 6, sag = 0.14;
        const at = (t: number): V3 => {
            const u = from + (to - from) * t, k = (t * hooks) % 1;
            return P(u, v, y - sag * 4 * k * (1 - k));
        };
        const n = N(0, d, 0);
        for (let i = 0; i < 60; i++) {
            const a = at(i / 60), b = at((i + 1) / 60);
            m.quad(a, b, [b[0], b[1] - 0.012, b[2]], [a[0], a[1] - 0.012, a[2]], WIRE, n);
        }
        const bulbs = 30;
        for (let i = 0; i < bulbs; i++) {
            const t = (i + 0.5) / bulbs, [x, yy, z] = at(t), c: V3 = [x, yy - 0.05, z];
            dot(m, c, 0.028, BULB, n);
            dot(glow, [c[0] + n[0] * 0.01, c[1], c[2] + n[2] * 0.01], 0.042, WARM, n);
        }
        for (let i = 0; i < 4; i++) {
            const [x, yy, z] = at((i + 0.5) / 4);
            lamps.push({ x: x + n[0] * 0.8, y: yy, z: z + n[2] * 0.8, r: 4, k: 0.14 });
        }
    }
    {   // the lantern on a hook beside the door
        const lu = DOOR_U1 + 0.28, lv = d * (HALF + 0.13), ly = 1.45, n = N(0, d, 0);
        const lf = new LocalFrame(...xz(P(lu, lv, 0)), ang, f.base);
        frameBox(m, f, lu - 0.015, lu + 0.015, d > 0 ? HALF : lv, d > 0 ? lv : -HALF, ly + 0.27, ly + 0.3, STEEL);   // the hook
        frameBox(m, lf, -0.08, 0.08, -0.08, 0.08, ly + 0.18, ly + 0.23, LANTERN);
        frameBox(m, lf, -0.07, 0.07, -0.07, 0.07, ly - 0.02, ly, LANTERN);
        for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const)
            frameBox(m, lf, a * 0.07 - 0.008, a * 0.07 + 0.008, b * 0.07 - 0.008, b * 0.07 + 0.008, ly, ly + 0.18, LANTERN);
        frameBox(glow, lf, -0.055, 0.055, -0.055, 0.055, ly + 0.01, ly + 0.17, FLAME);
        frameBox(m, lf, -0.03, 0.03, -0.03, 0.03, ly + 0.02, ly + 0.07, BULB);
        const [x, yy, z] = lf.P(0, 0, ly + 0.1);
        lamps.push({ x: x + n[0] * 0.3, y: yy, z: z + n[2] * 0.3, r: 6, k: 0.42 });
    }

    // --- what is solid: the body, the drawbar and gas box
    frameBox(solid, f, -3.1, 3.1, -HALF, HALF, Math.min(gy(0, 0), 0) - 0.1, 2.1, WHITE);
    frameBox(solid, f, 3.1, tip, -0.55, 0.55, Math.min(gy(3.8, 0), 0), by + 0.55, WHITE);

    const geo = m.geometry(), mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
    const mesh = new Mesh(geo, mat);
    mesh.name = 'husvagn';
    mesh.castShadow = mesh.receiveShadow = true;
    // the warm light: added, as bright as the night is dark, nothing by day
    const glowGeo = glow.geometry();
    const glowMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 });
    const glowMesh = new Mesh(glowGeo, glowMat);
    glowMesh.name = 'husvagn-glow';
    glowMesh.renderOrder = 5;
    glowMesh.onBeforeRender = () => { glowMat.opacity = Math.min(1, lampMap.w * 1.15); };
    addLamps(key, lamps);
    const objects: Object3D[] = [mesh, glowMesh];
    return {
        objects,
        collider: solid.trimesh(),
        dispose() { removeLamps(key); geo.dispose(); mat.dispose(); glowGeo.dispose(); glowMat.dispose(); },
    };
}

const xz = (p: V3): [number, number] => [p[0], p[2]];

/** A small diamond facing `n`, seen from both sides. */
function dot(m: MeshBuilder, c: V3, r: number, col: Color, n: V3) {
    const sx = -n[2], sz = n[0];   // across, level
    const a: V3 = [c[0] + sx * r, c[1], c[2] + sz * r], b: V3 = [c[0], c[1] + r * 1.3, c[2]];
    const e: V3 = [c[0] - sx * r, c[1], c[2] - sz * r], g: V3 = [c[0], c[1] - r * 1.3, c[2]];
    for (const s of [1, -1]) m.quad(a, b, e, g, col, [n[0] * s, 0, n[2] * s]);
}

/** A square bar from a to b. */
function bar(m: MeshBuilder, a: V3, b: V3, w: number, col: Color) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz);
    const f = new LocalFrame((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.atan2(dz, dx), a[1]);
    frameBox(m, f, -L / 2, L / 2, -w / 2, w / 2, -w / 2, w / 2, col);
}

/** A wheel standing in the caravan's u–y plane, at (u, v), its middle cy over the frame's base;
 *  s: the side it faces out to. */
function wheel(m: MeshBuilder, f: LocalFrame, u: number, v: number, s: number, cy: number, r: number) {
    const n = 18, w = 0.19, vo = v + s * w / 2, vi = v - s * w / 2;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, am = (a + b) / 2;
        const p = (t: number, vv: number, rr: number): V3 => f.P(u + rr * Math.cos(t), vv, cy + rr * Math.sin(t));
        m.quad(p(a, vo, r), p(b, vo, r), p(b, vi, r), p(a, vi, r), TYRE, f.N(Math.cos(am), 0, Math.sin(am)));
        m.quad(p(a, vo, r), p(b, vo, r), p(b, vo, r * 0.62), p(a, vo, r * 0.62), TYRE, f.N(0, s, 0));
        m.tri(f.P(u, vo + s * 0.01, cy), p(a, vo + s * 0.01, r * 0.62), p(b, vo + s * 0.01, r * 0.62), RIM, f.N(0, s, 0));
    }
}

/** The jockey wheel: small, rolling along the drawbar. */
function wheelAcross(m: MeshBuilder, f: LocalFrame, u: number, v: number, cy: number, r: number) {
    const n = 12, w = 0.06;
    for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, am = (a + b) / 2;
        const p = (t: number, vv: number): V3 => f.P(u + r * Math.cos(t), vv, cy + r * Math.sin(t));
        m.quad(p(a, v - w), p(b, v - w), p(b, v + w), p(a, v + w), TYRE, f.N(Math.cos(am), 0, Math.sin(am)));
        for (const s of [-1, 1]) m.tri(f.P(u, v + s * w, cy), p(a, v + s * w), p(b, v + s * w), TYRE, f.N(0, s, 0));
    }
}
