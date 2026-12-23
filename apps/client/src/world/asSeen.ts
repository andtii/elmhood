// What is many small things in one mesh or a few (a tile's trees, the bushes of its gardens), each of them drawn as
// how far the camera is from it asks: gone through again as the camera moves. And of those that are many, only the ones in view.
import { Vector3, type Camera, type PerspectiveCamera } from 'three';
import { MAP_REACH, THROWS } from './nearShadows.ts';

/** Where it is seen from. */
type Eye = { x: number; z: number };
export type Bounds = { minX: number; maxX: number; minZ: number; maxZ: number };

/** The camera may go this far (m) before the things are gone through again. */
const STEP = 4;

/** ?lod=off: everything in full, for comparing. */
export const IN_FULL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('lod') === 'off';

/** Which things (by place, [x, z] each) are drawn in full, coarse (from `near` m) and coarser still (from `mid` m),
 *  seen from (x, z): sets `order` to their numbers in that order, the ones near enough to throw a shadow first among
 *  the coarse; gives how many of each. `near` for one of `size` 1: a larger one is in full from as much farther. Pure. */
export function sortSeen(at: Float32Array, x: number, z: number, order: Uint16Array, near: number, mid: number, shadow = THROWS, size?: Float32Array): { near: number; shadow: number; mid: number } {
    const n = at.length / 2, counts = [0, 0, 0, 0];
    const ring = (k: number) => {
        const d = Math.hypot(at[k * 2]! - x, at[k * 2 + 1]! - z);
        return d < near * (size ? size[k]! : 1) ? 0 : d >= mid ? 3 : d < shadow ? 1 : 2;
    };
    for (let k = 0; k < n; k++) counts[ring(k)]++;
    const next = [0, counts[0], counts[0] + counts[1], counts[0] + counts[1] + counts[2]];
    for (let k = 0; k < n; k++) order[next[ring(k)]++] = k;
    return { near: counts[0], shadow: counts[1], mid: counts[1] + counts[2] };
}

const all = new Set<(eye: Eye) => void>();
let turn = 0;

/** To call every frame: sees to the things as seen from `eye`, some of them at a time (all of
 *  them in a dozen frames; `now`: at once). */
export function fitSeen(eye: Eye, now = false) {
    const part = turn++ % 12;
    let k = 0;
    for (const fit of all) if (now || k++ % 12 === part) fit(eye);
}

/** Has `sort` go through the things within `b` as seen from (x, z), until what it gives is called: at once as from far
 *  away, then as the camera moves (`step` m); once only while it is over `far` m from them all, where nothing about them changes. */
export function asSeen(b: Bounds, far: number, sort: (x: number, z: number) => void, step = STEP): () => void {
    let away: boolean | null = null, lx = 0, lz = 0;
    const fit = ({ x, z }: Eye) => {
        const off = Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ)) > far;
        if (off && away || away !== null && Math.hypot(x - lx, z - lz) < step) return;
        away = off; lx = x; lz = z;
        sort(x, z);
    };
    fit({ x: b.maxX + 2 * far, z: b.maxZ });
    all.add(fit);
    return () => { all.delete(fit); };
}

/** What is within this angle (radians) of the picture's edges counts as in view, and the camera may go so far (m), before it is worked out again. */
const MARGIN = 0.2, SLACK = 6;

/** Where it was last worked out from, and the four sides of what is in view then, facing in; `all`: no camera has looked yet, or it is one without a perspective. */
const looked = { at: new Vector3(), sides: [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const, all: true };
const fills = new Set<() => void>();
const from = new Vector3(), way = new Vector3();

/** Whether a ball may be in view, until the next time it is worked out; or, for what is gone through again more often than that (every
 *  few steps, and whenever `inView` calls), seen from `eye` with so much `slack` (m). */
export function mayBeInView(x: number, y: number, z: number, r: number, eye: Eye = looked.at, slack = SLACK): boolean {
    if (looked.all) return true;
    const { at, sides } = looked;
    for (let i = 0; i < 4; i++) { const n = sides[i]!; if (n.x * (x - eye.x) + n.y * (y - at.y) + n.z * (z - eye.z) < -r - slack) return false; }
    return true;
}

/** Where what is in view was last worked out from. */
export const lastLook = (): Eye => ({ x: looked.at.x, z: looked.at.z });

/** The shadow map as it is, and as it was when what is in view was last worked out: its middle, the way to the light, and the two ways across that. */
const light = { on: false, at: new Vector3(), way: new Vector3(0, 1, 0) }, lit = { on: false, at: new Vector3(), way: new Vector3(0, 1, 0), right: new Vector3(1, 0, 0), up: new Vector3(0, 0, 1) };
const UP = new Vector3(0, 1, 0);

/** To call every frame, before the picture is drawn: the middle of the shadow map, the way to the light, and whether anything throws a shadow. */
export function shadowsFrom(at: Vector3, way: Vector3, on: boolean) {
    light.at.copy(at);
    light.way.copy(way).normalize();
    light.on = on;
}

/** Whether the shadow map is another than when it was last looked at (it moves with the player; the light turns by a degree in minutes). */
const otherLight = () => light.on !== lit.on || light.on && (light.at.distanceToSquared(lit.at) > SLACK * SLACK || light.way.dot(lit.way) < 0.9999);

function lightAgain() {
    lit.on = light.on;
    lit.at.copy(light.at);
    lit.way.copy(light.way);
    lit.right.crossVectors(UP, lit.way).normalize();
    lit.up.crossVectors(lit.way, lit.right);
}

/** Whether a ball may throw a shadow in the shadow map, until the next time it is worked out. */
export function mayThrow(x: number, y: number, z: number, r: number): boolean {
    if (!lit.on) return false;
    const { at, right, up } = lit, far = MAP_REACH + r + 2 * SLACK, dx = x - at.x, dy = y - at.y, dz = z - at.z;
    return Math.abs(right.x * dx + right.y * dy + right.z * dz) < far && Math.abs(up.x * dx + up.y * dy + up.z * dz) < far;
}

/** Has `fill` called now, and each time what is in view, or in the shadow map, is another (`mayBeInView`, `mayThrow`), until what it gives is called. */
export function inView(fill: () => void): () => void {
    fill();
    fills.add(fill);
    return () => { fills.delete(fill); };
}

/** To call right before a picture is drawn, with its camera, wherever it has turned or jumped to: nothing in view is ever left out of the picture. */
export function lookFrom(camera: Camera) {
    const c = camera as PerspectiveCamera, m = c.matrixWorld;
    if (!c.isPerspectiveCamera) {
        if (!looked.all || otherLight()) { looked.all = true; lightAgain(); for (const fill of fills) fill(); }
        return;
    }
    // (how far out the picture's right side and its top are, a metre ahead)
    const right = 1 / c.projectionMatrix.elements[0]!, top = 1 / c.projectionMatrix.elements[5]!;
    from.setFromMatrixPosition(m);
    if (!looked.all && !otherLight() && from.distanceToSquared(looked.at) <= SLACK * SLACK) {
        let still = true;
        for (let k = 0; k < 4 && still; k++) {
            way.set(k & 1 ? right : -right, k & 2 ? top : -top, -1).transformDirection(m);
            for (let i = 0; i < 4; i++) if (looked.sides[i]!.dot(way) < 0) still = false;
        }
        if (still) return;
    }
    looked.all = false;
    lightAgain();
    looked.at.copy(from);
    const h = Math.min(1.5, Math.atan(right) + MARGIN), v = Math.min(1.5, Math.atan(top) + MARGIN), [a, b, d, e] = looked.sides;
    a.set(-Math.cos(h), 0, -Math.sin(h)).transformDirection(m);
    b.set(Math.cos(h), 0, -Math.sin(h)).transformDirection(m);
    d.set(0, -Math.cos(v), -Math.sin(v)).transformDirection(m);
    e.set(0, Math.cos(v), -Math.sin(v)).transformDirection(m);
    for (const fill of fills) fill();
}
