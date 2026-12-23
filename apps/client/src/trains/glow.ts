// What a lit train throws round it in the dark: the light from its windows on the platform or the ground beside it, its headlamps' on the track
// ahead, and their glare. Soft patches that go with the train, as the cars' headlights are (sky/headlights.ts): no light sources, nothing by day.
import { inRing, tileId, tileOfWorld } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { BufferGeometry, Float32BufferAttribute, Matrix4, Vector3, type Group } from 'three';
import { Beams, Glare, beamGeometry, windowLight } from '../sky/headlights.ts';
import { tileData } from '../world/tileIndex.ts';
import { HEAD } from './cars/build.ts';
import type { CarType } from './models.ts';
import type { CarModel } from './cars/car.ts';

/** Drawn for a car this near the camera (m), and at most so many patches. */
export const GLOW = 90;
const MOST = 160;
/** A patch is so long and reaches so far out from the car's side (m); it lies so high over the rails' top on a platform and on the ground beside the track. */
export const PIECE = 6.4, REACH = 3.4, PLATFORM = 0.545, GROUND = -0.17;
/** Beside a track with no platform it begins so far from the car's side; a platform's edge is no farther from the track's middle than this (m). */
const GAP = 0.24, FAR_EDGE = 3;

/** What has no lit windows along its sides: the engines and the goods wagons. */
const DARK_SIDES = new Set<CarType>(['rc6', 'snLoco', 'rd2', 'diesel', 'coilRed', 'coilBlue', 'boxRed', 'boxMixed', 'timber']);
export const hasWindows = (t: CarType) => !DARK_SIDES.has(t);

/** Where the lower headlamps are that are drawn by the paint (cars/material.ts): how high and how far from the middle (m). */
const PAINTED: Partial<Record<CarType, [y: number, z: number]>> = { pagaEnd: [1.76, 1.13], x2Power: [1.74, 0.86], x2Trailer: [1.74, 0.86], x55Panto: [1.61, 1.07], x55End: [1.61, 1.07], snLoco: [1.99, 1.28] };
const lamps = new Map<CarType, [number, number, number]>();
/** Where the glare of a cab's lower headlamps sits, on its right side: a hair before the lamps of the model, where it has some (HEAD), else before the painted ones. */
export function lampOf(type: CarType, { geo, box }: CarModel): [x: number, y: number, z: number] {
    let l = lamps.get(type);
    if (!l) {
        const kind = geo.getAttribute('aKind'), p = geo.getAttribute('position'), painted = PAINTED[type];
        let n = 0, x = 0, y = 0, z = 0;
        for (let i = 0; i < kind.count; i++) if (kind.getX(i) === HEAD && p.getZ(i) > 0.35 && p.getY(i) < 2.8) { n++; x += p.getX(i); y += p.getY(i); z += p.getZ(i); }
        lamps.set(type, (l = n ? [x / n + 0.15, y / n, z / n] : [box.x1 - 0.1, ...(painted ?? [1.7, 0.9])]));
    }
    return l;
}

/** Lying on y = 0 along x, its near edge at z = 0. */
function patch(): BufferGeometry {
    const g = new BufferGeometry(), h = PIECE / 2;
    g.setAttribute('position', new Float32BufferAttribute([-h, 0, 0, h, 0, 0, h, 0, REACH, -h, 0, REACH], 3));
    g.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    return g;
}

/** Where along a car of that box the patches lie (their middles, x): as many as fit between its ends, evenly. */
export function pieces({ x0, x1 }: CarModel['box']): number[] {
    const n = Math.max(1, Math.floor((x1 - x0 - 1) / PIECE)), mid = (x0 + x1) / 2;
    return Array.from({ length: n }, (_, i) => mid + (i - (n - 1) / 2) * PIECE);
}

type Ring = GenTile['areas'][number]['ring'];
/** A tile's platforms, each with its box: looked for once a tile, since this is asked many times a frame. */
const platforms = new WeakMap<GenTile['areas'], { ring: Ring; x0: number; x1: number; z0: number; z1: number }[]>();
export function platformsIn(areas: GenTile['areas']) {
    let list = platforms.get(areas);
    if (!list) {
        list = areas.filter((a) => a.kind === 'platform').map(({ ring }) => {
            const xs = ring.map((p) => p[0]!), zs = ring.map((p) => p[1]!);
            return { ring, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
        });
        platforms.set(areas, list);
    }
    return list;
}

/** Is there a platform at (x, z)? */
export function onPlatformAt(x: number, z: number): boolean {
    const { tx, ty } = tileOfWorld(x, z), t = tileData.get(tileId(tx, ty));
    if (!t) return false;
    for (const p of platformsIn(t.areas)) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && inRing(p.ring, x, z)) return true;
    return false;
}

const at = new Matrix4(), v = new Vector3(), turned = new Matrix4().makeRotationY(-Math.PI / 2);
export class TrainGlow {
    private readonly windows = new Beams(patch(), MOST, windowLight());
    private readonly beams = new Beams(beamGeometry(0), 8);
    private readonly glare = new Glare();
    constructor(root: Group) {
        this.windows.mesh.name = 'train-window-light'; this.beams.mesh.name = 'train-headlights';
        root.add(this.windows.mesh, this.beams.mesh, this.glare.points);
    }
    /** The light from the windows of a car at `m` (x forward, y up from the rails). */
    car(m: Matrix4, { box, width }: CarModel) {
        for (const x of pieces(box)) for (const side of [1, -1]) {
            // from the platform's edge, not over the gap before it
            let out = width + GAP, y = GROUND;
            for (let z = width; z < FAR_EDGE; z += 0.12) { v.set(x, 0, side * z).applyMatrix4(m); if (onPlatformAt(v.x, v.z)) { out = z + 0.05; y = PLATFORM; break; } }
            // (the patch turned half round on the other side)
            at.makeRotationY(side > 0 ? 0 : Math.PI).setPosition(x, y, side * out);
            this.windows.push(at.premultiply(m));
        }
    }
    /** The headlamps of the first car, which looks along +x. */
    head(m: Matrix4, type: CarType, model: CarModel, eye: Vector3) {
        const front = model.box.x1;
        // (a beam lies along -z from its nose)
        this.beams.push(at.makeTranslation(front, GROUND, 0).multiply(turned).premultiply(m));
        v.set(front + 1, 2, 0).applyMatrix4(m); const x = v.x, z = v.z;
        v.set(front, 2, 0).applyMatrix4(m);
        const fx = x - v.x, fz = z - v.z, ex = eye.x - v.x, ez = eye.z - v.z;
        if (fx * ex + fz * ez > 0.35 * Math.hypot(ex, ez)) {
            const [lx, ly, lz] = lampOf(type, model);
            for (const s of [-1, 1]) { v.set(lx, ly, s * lz).applyMatrix4(m); this.glare.add(v.x, v.y, v.z); }
        }
    }
    flush(night: number) { this.windows.flush(); this.beams.flush(); this.glare.flush(night); }
    dispose() { this.windows.dispose(); this.beams.dispose(); this.glare.dispose(); }
}
