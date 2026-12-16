// Road signs and street names (town/tiles/<id>/streets.gen.json, tools/pipeline/src/signs.ts), and
// the plates of the crossing and bus stop poles in the tile's props. Per tile: one mesh of poles,
// one of plates (one atlas for the whole town, drawn once) and one of street names (a small
// atlas of the tile's own).
import { CanvasTexture, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, SRGBColorSpace, BufferGeometry, Float32BufferAttribute, type Object3D } from 'three';
import type { GenTile, XZ } from '@elmhood/town-kit';
import { sampleGrid } from '../terrain.ts';
import { Geo, hsl } from '../nature/geo.ts';
import { propMaterial } from '../nature/materials.ts';
import { signSpot } from './signSpot.ts';

export type Sign = { p: XZ; a: number; s: string[] } | { p: XZ; names: { n: string; a: number }[] };

const CELL = 160, COLS = 6;
/** The atlas: every sign's front, and the grey backs of the shapes. */
const FRONTS = ['yield', 'stop', 'roundabout', 'shared', 'divided', 'parking', 'oneway', 'noentry', 'living', 'town', 'crossing', 'bus_stop', 'keepright', 'railway',
    'speed30', 'speed40', 'speed50', 'speed60', 'speed70', 'speed80', 'speed100'] as const;
type Shape = 'tri' | 'oct' | 'disc' | 'square' | 'wide' | 'cross';
const SHAPES: Shape[] = ['tri', 'oct', 'disc', 'square', 'wide', 'cross'];
const shapeOf = (k: string): Shape => k === 'yield' ? 'tri' : k === 'stop' ? 'oct' : k === 'railway' ? 'cross' : k === 'oneway' || k === 'town' || k === 'living' ? 'wide'
    : k === 'parking' || k === 'crossing' || k === 'bus_stop' ? 'square' : 'disc';
/** Plate sizes (m): a cell's width; a wide plate fills two thirds of its cell's height. */
const SIZE: Record<Shape, number> = { tri: 0.85, oct: 0.75, disc: 0.62, square: 0.62, wide: 0.9, cross: 1.15 };
const ROWS = Math.ceil((FRONTS.length + SHAPES.length) / COLS);

const BLUE = '#1457a8', RED = '#c8232c', YELLOW = '#f8cf1c', WHITE = '#f4f4f0', BLACK = '#17181a';

type Ctx = CanvasRenderingContext2D;
function outline(g: Ctx, s: Shape, inset: number) {
    const c = CELL / 2, r = CELL * 0.47 - inset;
    g.beginPath();
    if (s === 'disc') g.arc(c, c, r, 0, Math.PI * 2);
    else if (s === 'oct') for (let i = 0; i < 8; i++) g.lineTo(c + Math.cos(Math.PI / 8 + (i * Math.PI) / 4) * r, c + Math.sin(Math.PI / 8 + (i * Math.PI) / 4) * r);
    else if (s === 'tri') { const k = inset * 2; g.moveTo(CELL * 0.03 + k * 0.87, CELL * 0.1 + inset); g.lineTo(CELL * 0.97 - k * 0.87, CELL * 0.1 + inset); g.lineTo(c, CELL * 0.92 - k); }
    // the railway's: two boards across each other, wider than they are high
    else if (s === 'cross') for (const m of [1, -1]) {
        const a = 0.6, [ux, uy] = [Math.cos(a), Math.sin(a) * m], h = CELL * 0.07 - inset, l = r;
        for (const [i, [u, v]] of ([[-l, -h], [l, -h], [l, h], [-l, h]] as const).entries()) { const [x, y] = [c + ux * u - uy * v, c + uy * u + ux * v]; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
        g.closePath();
    }
    else if (s === 'square') g.roundRect(c - r, c - r, 2 * r, 2 * r, 12);
    else g.roundRect(c - r, c - r * 0.66, 2 * r, r * 1.32, 10);
    g.closePath();
}
const fill = (g: Ctx, s: Shape, inset: number, col: string) => { outline(g, s, inset); g.fillStyle = col; g.fill(); };
const text = (g: Ctx, t: string, size: number, col: string, x = CELL / 2, y = CELL / 2) => {
    g.font = `bold ${size}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y + size * 0.05);
};
function stroke(g: Ctx, w: number, col: string, ...lines: [number, number][][]) {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
    for (const l of lines) { g.beginPath(); for (const [x, y] of l) g.lineTo(x, y); g.stroke(); }
}
function walker(g: Ctx, x: number, y: number, k: number, col: string) {
    const p = (a: number, b: number): [number, number] => [x + a * k, y + b * k];
    g.fillStyle = col; g.beginPath(); g.arc(...p(0, -17), 5 * k, 0, 7); g.fill();
    stroke(g, 5.5 * k, col, [p(0, -9), p(0, 4)], [p(-8, 19), p(0, 4), p(8, 19)], [p(-9, 1), p(0, -8), p(9, 0)]);
}
function bicycle(g: Ctx, x: number, y: number, k: number, col: string) {
    const p = (a: number, b: number): [number, number] => [x + a * k, y + b * k];
    g.strokeStyle = col; g.lineWidth = 3.4 * k;
    for (const s of [-13, 13]) { g.beginPath(); g.arc(...p(s, 5), 9 * k, 0, 7); g.stroke(); }
    stroke(g, 3 * k, col, [p(-13, 5), p(-6, -8), p(8, -8), p(0, 5), p(-13, 5)], [p(-6, -8), p(0, 5)], [p(13, 5), p(7, -13), p(13, -13)], [p(-10, -12), p(-3, -12)]);
}
function arrow(g: Ctx, x0: number, y0: number, x1: number, y1: number, w: number, col: string) {
    const a = Math.atan2(y1 - y0, x1 - x0), h = w * 1.7, c = Math.cos(a), s = Math.sin(a);
    stroke(g, w, col, [[x0, y0], [x1 - c * h, y1 - s * h]]);
    g.fillStyle = col; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - c * h * 1.3 - s * h, y1 - s * h * 1.3 + c * h); g.lineTo(x1 - c * h * 1.3 + s * h, y1 - s * h * 1.3 - c * h); g.fill();
}
/** A round blue sign with a white rim. */
const blue = (g: Ctx, s: Shape) => { fill(g, s, 0, WHITE); fill(g, s, 5, BLUE); };

function face(g: Ctx, k: string) {
    const c = CELL / 2, s = shapeOf(k);
    if (k.startsWith('speed')) { fill(g, 'disc', 0, RED); fill(g, 'disc', 15, YELLOW); text(g, k.slice(5), k.length > 7 ? 56 : 72, BLACK); return; }
    switch (k) {
        case 'railway': fill(g, s, 0, RED); fill(g, s, 5, YELLOW); break;
        case 'yield': fill(g, s, 0, RED); fill(g, s, 12, YELLOW); break;
        case 'stop': fill(g, s, 0, WHITE); fill(g, s, 5, RED); text(g, 'STOP', 48, WHITE); break;
        case 'roundabout': blue(g, s); for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2 - 1.2, r = 38;
            g.strokeStyle = WHITE; g.lineWidth = 12; g.lineCap = 'butt'; g.beginPath(); g.arc(c, c, r, a, a - 1.35, true); g.stroke();
            const e = a - 1.4, x = c + Math.cos(e) * r, y = c + Math.sin(e) * r, tx = Math.sin(e), ty = -Math.cos(e);
            g.fillStyle = WHITE; g.beginPath(); g.moveTo(x + tx * 20, y + ty * 20); g.lineTo(x + ty * 15, y - tx * 15); g.lineTo(x - ty * 15, y + tx * 15); g.fill();
        } break;
        case 'shared': blue(g, s); walker(g, c, c - 24, 1.15, WHITE); bicycle(g, c, c + 33, 1.2, WHITE); stroke(g, 3, WHITE, [[26, c + 6], [CELL - 26, c + 6]]); break;
        case 'divided': blue(g, s); bicycle(g, c - 36, c, 0.95, WHITE); walker(g, c + 34, c, 1.2, WHITE); stroke(g, 4, WHITE, [[c + 4, 24], [c + 4, CELL - 24]]); break;
        case 'parking': blue(g, s); text(g, 'P', 108, WHITE); break;
        case 'oneway': blue(g, s); arrow(g, 30, c, CELL - 28, c, 20, WHITE); break;
        case 'noentry': fill(g, s, 0, RED); g.fillStyle = YELLOW; g.fillRect(30, c - 14, CELL - 60, 28); break;
        case 'living': blue(g, s); walker(g, 42, c + 4, 1.3, WHITE); walker(g, 70, c + 12, 0.8, WHITE); g.fillStyle = WHITE; g.beginPath(); g.moveTo(92, c + 30); g.lineTo(92, c - 6); g.lineTo(114, c - 28); g.lineTo(136, c - 6); g.lineTo(136, c + 30); g.fill(); break;
        case 'town': blue(g, s); g.fillStyle = WHITE; g.beginPath(); for (const [x, y] of [[22, 112], [22, 84], [44, 70], [58, 82], [58, 60], [70, 60], [76, 42], [82, 60], [94, 60], [94, 78], [116, 66], [138, 84], [138, 112]]) g.lineTo(x, y); g.fill(); break;
        case 'crossing': blue(g, s); g.fillStyle = WHITE; g.beginPath(); g.moveTo(c, 24); g.lineTo(CELL - 20, CELL - 30); g.lineTo(20, CELL - 30); g.fill(); walker(g, c, c + 14, 1.25, BLACK); stroke(g, 5, BLACK, [[52, CELL - 38], [66, CELL - 38]], [[94, CELL - 38], [108, CELL - 38]]); break;
        case 'keepright': blue(g, s); arrow(g, 42, 42, 118, 118, 18, WHITE); break;
        case 'bus_stop': blue(g, s); g.fillStyle = WHITE; g.beginPath(); g.roundRect(26, 50, 108, 58, 10); g.fill(); g.fillStyle = BLUE; for (let i = 0; i < 4; i++) g.fillRect(34 + i * 24, 58, 19, 20);
            g.fillStyle = WHITE; for (const x of [52, 108]) { g.beginPath(); g.arc(x, 108, 13, 0, 7); g.fill(); g.strokeStyle = BLUE; g.lineWidth = 4; g.stroke(); } break;
    }
}

function texture(c: HTMLCanvasElement): CanvasTexture {
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter;
    return t;
}
const plateMaterial = (map: CanvasTexture | null) => {
    const m = new MeshStandardMaterial({ map, roughness: 0.5, alphaTest: 0.5 });
    m.defines = { ...m.defines, NO_WEATHER: '' }; // no snow on an upright plate
    return m;
};

let shared: { plates: MeshStandardMaterial; poles: ReturnType<typeof propMaterial> } | undefined;
function materials() {
    if (shared) return shared;
    let map: CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = COLS * CELL; c.height = ROWS * CELL;
        const g = c.getContext('2d');
        if (g) {
            [...FRONTS, ...SHAPES].forEach((k, i) => {
                g.save();
                g.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
                if (i < FRONTS.length) face(g, k); else fill(g, k as Shape, 0, '#8d9296');
                g.restore();
            });
            map = texture(c);
        }
    }
    return shared = { plates: plateMaterial(map), poles: propMaterial(0.45) };
}

/** Upright textured quads. */
class Plates {
    pos: number[] = []; nor: number[] = []; uv: number[] = []; idx: number[] = [];
    /** A plate centred at (x, y, z), facing yaw a, with the texture's rectangle u0..u1, v0..v1 (v up). */
    add(x: number, y: number, z: number, a: number, w: number, h: number, u0: number, v0: number, u1: number, v1: number) {
        const s = Math.sin(a), c = Math.cos(a), k = this.pos.length / 3;
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            // right of the plate as its reader sees it: (c, -s) in x, z
            this.pos.push(x + (c * i * w) / 2, y + (j * h) / 2, z - (s * i * w) / 2);
            this.nor.push(s, 0, c);
            this.uv.push(i < 0 ? u0 : u1, j < 0 ? v0 : v1);
        }
        this.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    geometry() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
        g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
        g.setIndex(this.idx);
        g.computeBoundingSphere();
        return g;
    }
}

const POLE = hsl(0.58, 0.05, 0.62), PLATE_H = 0.2;
/** How high over the ground the lowest sign's lower edge is (m). */
const CLEAR = 2.0;

/** The tile's signs: meshes in world coordinates, and where each pole stands (for its collider). */
export function buildSigns(t: GenTile, signs: Sign[], tops?: Float32Array): { objects: Object3D[]; posts: { x: number; y: number; z: number; h: number }[]; dispose(): void } | null {
    // each with the street surface it stands on, where that is over the terrain (ground/tops.ts; a bus stop's sign there where it stands, signSpot.ts)
    const all: Sign[] = [...signs], on: number[] = signs.map((_, i) => tops?.[i] ?? NaN);
    for (const p of t.props) if (p.kind === 'crossing' || p.kind === 'bus_stop') { all.push({ p: p.kind === 'bus_stop' ? signSpot(p.p[0], p.p[1], t.props) : p.p, a: p.a ?? 0, s: [p.kind] }); on.push(p.top ?? NaN); }
    if (!all.length) return null;
    const M = materials(), g = t.terrain[0];
    const poles = new Geo(), plates = new Plates(), names = new Plates();
    const posts: { x: number; y: number; z: number; h: number }[] = [];
    const words = [...new Set(all.flatMap((s) => ('names' in s ? s.names.map((n) => n.n) : [])))];
    const atlas = nameAtlas(words);
    const cell = (i: number): [number, number, number, number] => {
        const u = (i % COLS) / COLS, v = 1 - (Math.floor(i / COLS) + 1) / ROWS;
        return [u, v, u + 1 / COLS, v + 1 / ROWS];
    };
    for (const [i, s] of all.entries()) {
        const [x, z] = s.p, y = Number.isNaN(on[i]!) ? sampleGrid(g, x, z) : on[i]!;
        let top: number;
        if ('names' in s) {
            top = y + 2.75;
            s.names.forEach((n, i) => {
                const w = atlas.width(n.n), at = top - 0.12 - i * (PLATE_H + 0.03);
                const r = atlas.rect(n.n);
                // hung on the pole by its middle, 2 cm off it on both sides
                for (const f of [0, Math.PI]) names.add(x + Math.sin(n.a + f) * 0.045, at, z + Math.cos(n.a + f) * 0.045, n.a + f, w, PLATE_H, ...r);
            });
        } else {
            const sizes = s.s.map((k) => SIZE[shapeOf(k)]);
            const hs = s.s.map((k, i) => (shapeOf(k) === 'wide' ? sizes[i] * 0.66 : sizes[i]) * 0.95);
            top = y + (s.s[0] === 'keepright' ? 0.75 : CLEAR) + hs.reduce((a, b) => a + b, 0);
            let at = top;
            s.s.forEach((k, i) => {
                at -= hs[i] / 2;
                const dx = Math.sin(s.a), dz = Math.cos(s.a), w = sizes[i];
                const f = FRONTS.indexOf(k as never);
                if (f >= 0) {
                    plates.add(x + dx * 0.045, at, z + dz * 0.045, s.a, w, w, ...cell(f));
                    plates.add(x + dx * 0.035, at, z + dz * 0.035, s.a + Math.PI, w, w, ...cell(FRONTS.length + SHAPES.indexOf(shapeOf(k))));
                }
                at -= hs[i] / 2;
            });
        }
        poles.tube([x, y - 0.2, z], [x, top, z], 0.032, 0.032, 6, POLE);
        posts.push({ x, y, z, h: top - y });
    }
    const objects: Object3D[] = [], trash: { dispose(): void }[] = [];
    const add = (geo: BufferGeometry, mat: Mesh['material'], name: string, shadow: boolean) => {
        const m = new Mesh(geo, mat);
        m.name = name; m.castShadow = shadow; m.receiveShadow = true;
        objects.push(m); trash.push(geo);
    };
    add(poles.geometry(), M.poles, 'sign-poles', true);
    if (plates.idx.length) add(plates.geometry(), M.plates, 'signs', true);
    if (names.idx.length) {
        const mat = plateMaterial(atlas.texture);
        mat.alphaTest = 0;
        add(names.geometry(), mat, 'street-names', false);
        trash.push(mat);
        if (atlas.texture) trash.push(atlas.texture);
    }
    return { objects, posts, dispose: () => trash.forEach((d) => d.dispose()) };
}

const ROW = 40, SHEET = 512;
/** One row per street name: white on blue, with a white rim. */
function nameAtlas(words: string[]) {
    const rows = Math.max(1, words.length);
    const px = (n: string) => Math.min(SHEET, Math.round(n.length * 17 + 30));
    let tex: CanvasTexture | null = null;
    if (words.length && typeof document !== 'undefined') {
        const c = document.createElement('canvas');
        c.width = SHEET; c.height = rows * ROW;
        const g = c.getContext('2d');
        if (g) {
            g.fillStyle = WHITE; g.fillRect(0, 0, c.width, c.height);
            g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 27px "Helvetica Neue", Arial, sans-serif';
            words.forEach((n, i) => {
                g.fillStyle = BLUE; g.fillRect(2, i * ROW + 2, px(n) - 4, ROW - 4);
                g.fillStyle = WHITE; g.fillText(n, px(n) / 2, i * ROW + ROW / 2 + 1, px(n) - 16);
            });
            tex = texture(c);
        }
    }
    return {
        texture: tex,
        width: (n: string) => (px(n) / ROW) * PLATE_H,
        rect: (n: string): [number, number, number, number] => { const i = words.indexOf(n); return [0, 1 - (i + 1) / rows, px(n) / SHEET, 1 - i / rows]; },
    };
}
