// Road signs (what is on them: signFaces.ts) and street names (town/tiles/<id>/streets.gen.json, tools/pipeline/src/signs.ts), and
// the plates of the crossing and bus stop poles in the tile's props. Per tile: one mesh of poles with the plates' edges and backs,
// one of the plates' fronts (one atlas for the whole town, drawn once) and one of street names (a small
// atlas of the tile's own).
import { type BufferGeometry, type CanvasTexture, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { TIMETABLE, canvasPicture } from '@elmhood/town-kit';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { Geo, hsl, type V3 } from '../nature/geo.ts';
import { reflective } from '../../sky/reflex.ts';
import { FRONTS, SIZE, type Front, outline, paintFront, shapeOf } from './signFaces.ts';
import { propMaterial } from '../nature/materials.ts';
import { firstThrowRange } from '../nearShadows.ts';
import { signSpot } from './signSpot.ts';
import { post, POST_TOP } from '../../crossings/post.ts';

export type Sign = { p: XZ; a: number; s: string[] } | { p: XZ; /** its own height, on a platform */ y?: number; names: { n: string; a: number; /** how high the plate is, where it is another than a street's (m) */ h?: number }[] };

/** The atlas: every sign's front, each stretched to its cell. */
const CELL = 256, COLS = 5, ROWS = Math.ceil(FRONTS.length / COLS);

function texture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void): CanvasTexture | null {
    const t = canvasPicture(w, h, paint, 8, 'seen');
    if (t) t.minFilter = LinearMipmapLinearFilter;
    return t;
}
const plateMaterial = (map: CanvasTexture | null) => {
    const m = new MeshStandardMaterial({ map, roughness: 0.5 });
    m.defines = { ...m.defines, NO_WEATHER: '' }; // no snow on an upright plate
    return reflective(m);
};

let shared: { plates: MeshStandardMaterial; poles: ReturnType<typeof propMaterial> } | undefined;
function materials() {
    if (shared) return shared;
    const map = texture(COLS * CELL, ROWS * CELL, (g) => FRONTS.forEach((k, i) => {
        const [w, h] = SIZE[shapeOf(k)];
        g.save();
        g.beginPath(); g.rect((i % COLS) * CELL, Math.floor(i / COLS) * CELL, CELL, CELL); g.clip();
        g.translate((i % COLS + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL); g.scale(CELL / w, CELL / h);
        paintFront(g, k);
        g.restore();
    }));
    return shared = { plates: plateMaterial(map), poles: propMaterial(0.45) };
}

const POLE = hsl(0.58, 0.05, 0.62), PLATE_H = 0.2;
/** What the pole, the plates' edges and backs and what holds them are made of. */
const EDGE = hsl(0.58, 0.03, 0.68), BACK = hsl(0.58, 0.04, 0.56), CLAMP = hsl(0.58, 0.04, 0.48);
/** The pole's half width; how far out from its middle a plate's back is, how thick it is with its folded edge (m). */
const THICK = 0.03, OUT = 0.044, DEEP = 0.02;

/** The metal of signs: the plates' backs and the poles, which throw their shadow, and what is too narrow to (edges, rails, clamps). */
class Metal {
    wide = new Geo(); fine = new Geo();
    append(o: Metal, at: V3, yaw = 0) { this.wide.append(o.wide, at, yaw); this.fine.append(o.fine, at, yaw); }
    /** All in one, and how many of its indices throw a shadow. */
    geometry(): { geo: BufferGeometry; throwing: number } {
        const all = new Geo();
        all.append(this.wide); all.append(this.fine);
        return { geo: all.geometry(), throwing: this.wide.idx.length };
    }
}

/** A plate cut to the outline `o` (m, counter-clockwise from the front) about (0, y): its front with the picture's cell on it into `front`, its back and edge into `metal`, its front looking along +z. */
function plate(front: Geo, metal: Metal, o: readonly (readonly [number, number])[], y: number, w: number, h: number, [u0, v0, u1, v1]: readonly [number, number, number, number], out = OUT, deep = DEEP) {
    const k = front.count, z1 = out + deep;
    for (const [a, b] of o) front.vert([a, y + b, z1], [0, 0, 1], u0 + (u1 - u0) * (a / w + 0.5), v0 + (v1 - v0) * (b / h + 0.5), BACK);
    for (let i = 1; i + 1 < o.length; i++) front.idx.push(k, k + i, k + i + 1);
    metal.wide.fan([...o].reverse().map(([a, b]): V3 => [a, y + b, out]), [0, 0, -1], BACK);
    for (const [i, [a, b]] of o.entries()) {
        const [c, d] = o[(i + 1) % o.length]!;
        metal.fine.fan([[a, y + b, z1], [a, y + b, out], [c, y + d, out], [c, y + d, z1]], [d - b, a - c, 0], EDGE);
    }
}
/** What holds a plate at the height `y`: a rail `w` long across its back and a clamp round the pole. */
function held({ fine }: Metal, y: number, w: number) {
    fine.box([-w / 2, y - 0.015, THICK - 0.004], [w / 2, y + 0.015, OUT + 0.001], CLAMP, [0, 0], (_, __, n) => n[2] < 1 && !n[0]);
    fine.tube([0, y - 0.022, 0], [0, y + 0.022, 0], THICK + 0.006, THICK + 0.006, 6, CLAMP);
}
/** A pole up to `top` over the ground, with a sleeve at its foot and a lid. */
function pole({ wide, fine }: Metal, top: number) {
    wide.tube([0, -0.2, 0], [0, top, 0], THICK, THICK, 8, POLE);
    fine.fan(Array.from({ length: 8 }, (_, i): V3 => [Math.sin((i * Math.PI) / 4) * THICK, top, Math.cos((i * Math.PI) / 4) * THICK]), [0, 1, 0], CLAMP);
    fine.tube([0, -0.1, 0], [0, 0.1, 0], 0.05, 0.034, 8, CLAMP);
}

/** The timetable on a bus stop's pole, under the plate with its name (buses/BusStops.tsx): the shelters' (town-kit), smaller. */
function timetable(metal: Metal) {
    const { w, h, deep, sheets } = TIMETABLE, k = 0.68, y = 1.33, z = OUT + deep;
    metal.wide.box([(-w * k) / 2, y - (h * k) / 2, OUT], [(w * k) / 2, y + (h * k) / 2, z], CLAMP);
    for (const { from: [a, b], to: [c, d], out, col } of sheets) metal.fine.fan([[a * k, y + b * k, z + out], [c * k, y + b * k, z + out], [c * k, y + d * k, z + out], [a * k, y + d * k, z + out]], [0, 0, 1], col);
    for (const f of [0.3, -0.3]) held(metal, y + f * h * k, w * k * 0.7);
}

/** A picture's rectangle in the atlas. */
const cell = (i: number): [number, number, number, number] => {
    const u = (i % COLS) / COLS, v = 1 - (Math.floor(i / COLS) + 1) / ROWS;
    return [u, v, u + 1 / COLS, v + 1 / ROWS];
};
const models = new Map<string, { front: Geo; metal: Metal; top: number }>();
/** A pole with these signs on it, the first at the top, in its own frame: its front along +z, the ground at 0. */
function signPole(kinds: readonly string[]) {
    const key = kinds.join(), had = models.get(key);
    if (had) return had;
    const front = new Geo(), metal = new Metal(), known = kinds.filter((k): k is Front => FRONTS.includes(k as Front)), GAP = 0.03;
    const high = known.map((k) => SIZE[shapeOf(k)][1] / 100), top = (kinds[0] === 'keepright' ? 0.75 : CLEAR) + high.reduce((a, b) => a + b, 0) + GAP * Math.max(0, high.length - 1);
    let at = top;
    known.forEach((k, i) => {
        const s = shapeOf(k), h = high[i]!, w = SIZE[s][0] / 100, y = at - h / 2;
        plate(front, metal, outline(s).map(([a, b]) => [a / 100, b / 100] as const), y, w, h, cell(FRONTS.indexOf(k)));
        for (const f of h > 0.4 ? [0.24, -0.2] : [0]) held(metal, y + f * h, w * (s === 'tri' ? (0.5 + f) * 0.8 : 0.62));
        at -= h + GAP;
    });
    if (kinds[0] === 'bus_stop') timetable(metal);
    pole(metal, top - 0.02);
    const made = { front, metal, top };
    models.set(key, made);
    return made;
}

/** The bus stop's sign on a pole of its own, where the map has none: what it is drawn with, in its own frame. */
export function busStopPole() {
    const { front, metal } = signPole(['bus_stop']), M = materials();
    return [[metal.geometry().geo, M.poles], [front.geometry(), M.plates]] as const;
}

/** How high over the ground the lowest sign's lower edge is (m). */
const CLEAR = 2.0;

/** The tile's signs: meshes in world coordinates, and where each pole stands (for its collider). */
export function buildSigns(t: GenTile, signs: Sign[], tops?: Float32Array): { objects: Object3D[]; posts: { x: number; y: number; z: number; h: number }[]; dispose(): void } | null {
    // each with the street surface it stands on, where that is over the terrain (ground/tops.ts; a bus stop's sign there where it stands, signSpot.ts)
    const all: Sign[] = [...signs], on: number[] = signs.map((_, i) => tops?.[i] ?? NaN);
    for (const p of t.props) if (p.kind === 'crossing' || p.kind === 'bus_stop') { all.push({ p: p.kind === 'bus_stop' ? signSpot(p.p[0], p.p[1], t.props) : p.p, a: p.a ?? 0, s: [p.kind] }); on.push(p.top ?? NaN); }
    if (!all.length) return null;
    const M = materials(), g = t.terrain[0];
    const poles = new Metal(), plates = new Geo(), names = new Geo();
    const posts: { x: number; y: number; z: number; h: number }[] = [];
    const words = [...new Set(all.flatMap((s) => ('names' in s ? s.names.map((n) => n.n) : [])))];
    const atlas = nameAtlas(words);
    for (const [i, s] of all.entries()) {
        const [x, z] = s.p, y = 'y' in s && s.y !== undefined ? s.y : Number.isNaN(on[i]!) ? sampleGrid(g, x, z) : on[i]!;
        // the railway's cross where one goes over on foot: the one at every level crossing, on its own post
        if ('s' in s && s.s[0] === 'railway') {
            poles.wide.append(post(false, 1), [x, y, z], s.a);
            posts.push({ x, y, z, h: POST_TOP });
            continue;
        }
        if (!('names' in s)) {
            const { front, metal, top } = signPole(s.s);
            poles.append(metal, [x, y, z], s.a); plates.append(front, [x, y, z], s.a);
            posts.push({ x, y, z, h: top });
            continue;
        }
        const top = 2.75;
        let low = top - 0.02;
        for (const n of s.names) {
            const h = n.h ?? PLATE_H, w = (atlas.width(n.n) * h) / PLATE_H, mid = low - h / 2, a = w / 2, b = h / 2;
            low -= h + 0.03;
            const front = new Geo(), metal = new Metal();
            plate(front, metal, [[-a, -b], [a, -b], [a, b], [-a, b]], 0, w, h, atlas.rect(n.n), THICK + 0.002, 0.012);
            // one on either side of the pole
            for (const f of [0, Math.PI]) { names.append(front, [x, y + mid, z], n.a + f); poles.append(metal, [x, y + mid, z], n.a + f); }
        }
        const metal = new Metal();
        pole(metal, top);
        poles.append(metal, [x, y, z]);
        posts.push({ x, y, z, h: top });
    }
    const objects: Object3D[] = [], trash: { dispose(): void }[] = [];
    const add = (geo: BufferGeometry, mat: Mesh['material'], name: string, shadow: boolean) => {
        const m = new Mesh(geo, mat);
        m.name = name; m.castShadow = shadow; m.receiveShadow = true;
        objects.push(m); trash.push(geo);
    };
    const { geo, throwing } = poles.geometry();
    add(geo, M.poles, 'sign-poles', true);
    firstThrowRange(objects[0] as Mesh, () => throwing);
    if (plates.idx.length) add(plates.geometry(), M.plates, 'signs', true);
    if (names.idx.length) {
        const mat = plateMaterial(atlas.texture);
        add(names.geometry(), mat, 'street-names', false);
        trash.push(mat);
        if (atlas.texture) trash.push(atlas.texture);
    }
    return { objects, posts, dispose: () => trash.forEach((d) => d.dispose()) };
}

const ROW = 40, SHEET = 512, BLUE = '#00529a', WHITE = '#f6f6f2';
/** One row per street name: white on blue, with a white rim. */
function nameAtlas(words: string[]) {
    const rows = Math.max(1, words.length);
    const px = (n: string) => Math.min(SHEET, Math.round(n.length * 17 + 30));
    const tex = words.length ? texture(SHEET, rows * ROW, (g) => {
        g.fillStyle = WHITE; g.fillRect(0, 0, SHEET, rows * ROW);
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 27px "Helvetica Neue", Arial, sans-serif';
        words.forEach((n, i) => {
            g.fillStyle = BLUE; g.fillRect(2, i * ROW + 2, px(n) - 4, ROW - 4);
            g.fillStyle = WHITE; g.fillText(n, px(n) / 2, i * ROW + ROW / 2 + 1, px(n) - 16);
        });
    }) : null;
    return {
        texture: tex,
        width: (n: string) => (px(n) / ROW) * PLATE_H,
        rect: (n: string): [number, number, number, number] => { const i = words.indexOf(n); return [0, 1 - (i + 1) / rows, px(n) / SHEET, 1 - i / rows]; },
    };
}
