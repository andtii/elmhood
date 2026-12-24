// The mark over a place where one can play, borrow or travel from: a ring that floats in the air, whole and clear of the ground however
// steep it is, rocking slowly as it bobs, a gem that spins over its middle, and under it a soft light laid on the ground itself. One mesh a mark, all with one material (the
// colours are in the corners), so a mark is one draw call and none has anything of its own to write to the card while it moves.
import { BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshBasicMaterial } from 'three';

/** How large the ring is (m, to its middle), how thick, and how high over the highest ground under it. */
export type MarkLook = { r: number; thick: number; up: number };
export const RING: MarkLook = { r: 1.3, thick: 0.1, up: 0.6 };

/** The light on the ground: so far out beyond the ring (m), over the ground, in so many steps out and round. */
const BEYOND = 1, OVER = 0.05, OUT = 6, ROUND = 32;
/** The ring's own corners, round it and round its tube. */
const ALONG = 48, TUBE = 8;
/** The gem's width from its middle (m). */
const GEM = 0.3;
/** Its middle, so high over the ring (m): over the heads of those who stand there, and clear of a notice board. */
const GEM_UP = 2.35;
/** It bobs so far (m) and rocks so far (m at its rim). */
export const BOB = 0.09, ROCK = 0.08;

const uniforms = { markTime: { value: 0 } };
let shared: MeshBasicMaterial | null = null;
/** Every mark's material. `ride`: how much of the ring's movement a corner has (the light on the ground has none), and how fast it goes round. */
function markMaterial() {
    if (shared) return shared;
    shared = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    shared.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, uniforms);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 ride;\nuniform float markTime;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
    if (ride.x > 0.0) {
        float own = modelMatrix[3].x * 0.7 + modelMatrix[3].z;
        transformed.y += ride.x * ${BOB.toFixed(3)} * sin(markTime * 1.6 + own);
        // the gem goes round; the ring rocks (never the gem: its tips are on the axis, where atan has no answer)
        if (ride.y > 0.0) {
            float go = markTime * ride.y, c = cos(go), s = sin(go);
            transformed.xz = vec2(c * transformed.x - s * transformed.z, s * transformed.x + c * transformed.z);
        } else transformed.y += ride.x * ${ROCK.toFixed(3)} * sin(atan(transformed.z, transformed.x) - markTime * 1.1 + own);
    }`);
    };
    shared.customProgramCacheKey = () => 'place-mark';
    return shared;
}
/** Moves them all on: once a frame. */
export const tickMarks = (t: number) => { uniforms.markTime.value = t; };

/** `ground`: how high the ground lies at a place from the mark's own middle (m from it), over its foot. */
export function markGeometry(ink: string, ground: (dx: number, dz: number) => number, look: MarkLook = RING): BufferGeometry {
    const pos: number[] = [], col: number[] = [], ride: number[] = [], idx: number[] = [];
    const base = new Color(ink), white = new Color('#ffffff'), light = base.clone().lerp(white, 0.42), dark = base.clone().multiplyScalar(0.62), c = new Color();
    const v = (x: number, y: number, z: number, k: Color, a: number, r = 0, turn = 0) => { pos.push(x, y, z); col.push(k.r, k.g, k.b, a); ride.push(r, turn); return pos.length / 3 - 1; };
    const quad = (a: number, b: number, d: number, e: number) => idx.push(a, b, d, b, e, d);
    // the light on the ground: strongest under the ring
    const LIGHT = look.r + BEYOND;
    for (let i = 0; i <= OUT; i++) for (let j = 0; j <= ROUND; j++) {
        const r = (LIGHT * i) / OUT, t = (j / ROUND) * Math.PI * 2, x = Math.cos(t) * r, z = Math.sin(t) * r, off = (r - look.r) / (r < look.r ? look.r : LIGHT - look.r);
        v(x, ground(x, z) + OVER, z, base, r >= LIGHT ? 0 : r < look.r ? 0.2 + 0.32 * (1 + off) ** 2 : 0.52 * (1 - off) ** 2);
    }
    for (let i = 0; i < OUT; i++) for (let j = 0; j < ROUND; j++) { const a = i * (ROUND + 1) + j; quad(a, a + 1, a + ROUND + 1, a + ROUND + 2); }
    // clear of the highest ground under it, wherever that is
    const y0 = ringHeight(ground, look);
    const ring = pos.length / 3;
    for (let i = 0; i <= ALONG; i++) for (let j = 0; j <= TUBE; j++) {
        const t = (i / ALONG) * Math.PI * 2, u = (j / TUBE) * Math.PI * 2, up = Math.sin(u), r = look.r + Math.cos(u) * look.thick;
        c.copy(base).lerp(up > 0 ? light : dark, Math.abs(up) ** 1.4);
        v(Math.cos(t) * r, y0 + up * look.thick, Math.sin(t) * r, c, 1, 1);
    }
    for (let i = 0; i < ALONG; i++) for (let j = 0; j < TUBE; j++) { const a = ring + i * (TUBE + 1) + j; quad(a, a + 1, a + TUBE + 1, a + TUBE + 2); }
    for (let k = 0; k < 6; k++) {
        // each side of it one shade, so it glitters as it turns
        const t0 = (k / 6) * Math.PI * 2, t1 = ((k + 1) / 6) * Math.PI * 2, y = y0 + GEM_UP, p = (t: number, key: Color) => v(Math.cos(t) * GEM, y, Math.sin(t) * GEM, key, 1, 1, 1.5);
        const top = c.copy(base).lerp(white, [0.75, 0.35, 0.6][k % 3]!).clone(), low = c.copy(base).multiplyScalar([1, 0.72, 0.86][k % 3]!).clone();
        idx.push(p(t0, top), v(0, y + 0.2, 0, top, 1, 1, 1.5), p(t1, top), p(t0, low), p(t1, low), v(0, y - 0.52, 0, low, 1, 1, 1.5));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 4));
    g.setAttribute('ride', new Float32BufferAttribute(ride, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    g.boundingSphere!.radius += BOB + ROCK;
    return g;
}

/** How high the ring's middle hangs over its foot. */
export function ringHeight(ground: (dx: number, dz: number) => number, look: MarkLook = RING): number {
    let top = -Infinity;
    for (let r = 0; r <= look.r + look.thick + 0.2; r += 0.25) for (let j = 0; j < 24; j++) { const t = (j / 24) * Math.PI * 2; top = Math.max(top, ground(Math.cos(t) * r, Math.sin(t) * r)); }
    return top + look.up;
}

/** A mark, its foot at the mesh's own place. Dispose of its geometry when it goes. */
export function placeMark(ink: string, ground: (dx: number, dz: number) => number, look: MarkLook = RING): Mesh {
    const m = new Mesh(markGeometry(ink, ground, look), markMaterial());
    m.name = 'ring';
    m.renderOrder = 1;
    return m;
}
