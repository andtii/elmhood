// Boards with something painted on them (the island's road signs, direction boards): one texture with
// every design once, one mesh of all the faces. Their backs and edges go into the furniture's mesh.
import { BufferGeometry, Color, Float32BufferAttribute, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial } from 'three';
import { LocalFrame, canvasPicture, frameBox, type MeshBuilder, type V3 } from '@elmhood/town-kit';

export type Ctx = CanvasRenderingContext2D;
/** A board: its size (m), and what is painted on it, in a box of w x h pixels. */
export type Board = { w: number; h: number; disc?: boolean; paint: (g: Ctx, w: number, h: number) => void };

const SHEET = 1024, GAP = 4, SHARP = 190;   // pixels per metre, at most
const BACK = new Color('#3d4144');

/** Where boxes of these sizes go on the sheet, in rows, the tallest first; null: no room. Pure. */
export function pack(sizes: readonly { w: number; h: number }[], k: number): [number, number][] | null {
    const at: [number, number][] = [];
    let x = 0, y = 0, row = 0;
    for (const i of sizes.map((_, n) => n).sort((a, b) => sizes[b].h - sizes[a].h)) {
        const w = Math.ceil(sizes[i].w * k), h = Math.ceil(sizes[i].h * k);
        if (x + w > SHEET) { x = 0; y += row + GAP; row = 0; }
        if (x + w > SHEET || y + h > SHEET) return null;
        at[i] = [x, y];
        x += w + GAP;
        row = Math.max(row, h);
    }
    return at;
}

export class BoardSheet {
    private faces: { b: Board; p: [V3, V3, V3, V3]; n: V3 }[] = [];
    private trash: { dispose(): void }[] = [];

    /** Hangs a board on a post: `f` stands at the post's foot with v towards the reader, the board's
     *  lower edge `y` up and its middle `u` aside, `v` in front of the post. */
    hang(m: MeshBuilder, f: LocalFrame, b: Board, y: number, v = 0.09, u = 0) {
        const { w, h } = b;
        this.faces.push({ b, p: [f.P(u - w / 2, v + 0.012, y), f.P(u + w / 2, v + 0.012, y), f.P(u + w / 2, v + 0.012, y + h), f.P(u - w / 2, v + 0.012, y + h)], n: f.N(0, 1, 0) });
        if (b.disc) {
            const cy = y + h / 2, r = w / 2 - 0.005, out = f.N(0, -1, 0);
            for (let i = 0; i < 16; i++) {
                const a = (i / 16) * Math.PI * 2, c = ((i + 1) / 16) * Math.PI * 2;
                m.tri(f.P(u, v, cy), f.P(u + Math.cos(a) * r, v, cy + Math.sin(a) * r), f.P(u + Math.cos(c) * r, v, cy + Math.sin(c) * r), BACK, out);
            }
        } else frameBox(m, f, u - w / 2, u + w / 2, v - 0.022, v + 0.008, y, y + h, BACK);
        // the clamps that hold it
        for (const k of h > 0.5 ? [0.2, 0.8] : [0.5]) frameBox(m, f, u - 0.06, u + 0.06, 0, v, y + h * k - 0.03, y + h * k + 0.03, BACK);
    }

    /** All of it at once: the sheet painted, the mesh made. */
    build(): Mesh | null {
        const parts = this.parts();
        for (;;) { const r = parts.next(); if (r.done) return r.value; }
    }

    /** The same a part at a time (world/steps.ts): a board painted a part, the mesh in the last. */
    *parts(): Generator<void, Mesh | null, undefined> {
        if (typeof document === 'undefined' || !this.faces.length) return null;
        const kinds = [...new Set(this.faces.map((f) => f.b))];
        let k = SHARP, at = pack(kinds, k);
        while (!at && k > 20) at = pack(kinds, k *= 0.95);
        if (!at) return null;
        const paint = (g: Ctx, i: number) => {
            g.save();
            g.translate(...at[i]);
            kinds[i].paint(g, kinds[i].w * k, kinds[i].h * k);
            g.restore();
        };
        // the first time a board a part, on the canvas as it comes; all at once when the graphics card has lost it
        const sheet: { g?: Ctx; done?: boolean } = {};
        const tex = canvasPicture(SHEET, SHEET, (g) => { sheet.g = g; if (sheet.done) kinds.forEach((_, i) => paint(g, i)); }, 8);
        if (!tex || !sheet.g) return null;
        tex.minFilter = LinearMipmapLinearFilter;
        for (const i of kinds.keys()) { paint(sheet.g, i); yield; }
        sheet.done = true;
        const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
        for (const { b, p, n } of this.faces) {
            const [x, y] = at[kinds.indexOf(b)], o = pos.length / 3;
            const u0 = x / SHEET, u1 = (x + b.w * k) / SHEET, v1 = 1 - y / SHEET, v0 = 1 - (y + b.h * k) / SHEET;
            for (const q of p) { pos.push(...q); nor.push(...n); }
            uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
            idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        const mat = new MeshStandardMaterial({ map: tex, roughness: 0.5, alphaTest: 0.5 });
        mat.defines = { ...mat.defines, NO_WEATHER: '' };   // no snow on an upright board
        this.trash.push(geo, mat, tex);
        const mesh = new Mesh(geo, mat);
        mesh.name = 'boards';
        mesh.receiveShadow = true;
        return mesh;
    }
    dispose() { this.trash.forEach((d) => d.dispose()); }
}

// ---- painting

export const INK = { blue: '#1450a3', green: '#0c7a58', yellow: '#f2bf17', white: '#eff0ec', orange: '#e8721c', black: '#1b1c1e', red: '#c8232c' };

/** Text centred at (x, y), `px` tall, squeezed to `wide`. */
export function word(g: Ctx, s: string, x: number, y: number, px: number, col: string, wide: number, weight = 600) {
    g.font = `${weight} ${px}px "Helvetica Neue", Arial, "Noto Sans", sans-serif`;
    const w = g.measureText(s).width;
    if (w > wide) g.font = `${weight} ${(px * wide) / w}px "Helvetica Neue", Arial, "Noto Sans", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col;
    g.fillText(s, x, y + px * 0.05);
}

/** A plate with a line round it. */
export function plate(g: Ctx, w: number, h: number, bg: string, rim: string | null) {
    g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, Math.min(w, h) * 0.06); g.fill();
    if (rim) { const t = Math.max(1.5, Math.min(w, h) * 0.02); g.strokeStyle = rim; g.lineWidth = t; g.beginPath(); g.roundRect(t * 1.5, t * 1.5, w - 3 * t, h - 3 * t, Math.min(w, h) * 0.05); g.stroke(); }
}

/** A board of text: lines share its height by their weights. */
export function lines(w: number, h: number, bg: string, fg: string, rows: (string | [text: string, share: number])[], rim: string | null = fg): Board {
    return {
        w, h, paint: (g, W, H) => {
            plate(g, W, H, bg, rim);
            const list = rows.map((r) => (typeof r === 'string' ? [r, 1] as const : r)), all = list.reduce((s, [, k]) => s + k, 0), free = H * 0.88;
            let y = H * 0.06;
            for (const [s, k] of list) { const t = (free * k) / all; word(g, s, W / 2, y + t / 2, t * 0.74, fg, W * 0.88); y += t; }
        },
    };
}

/** An arrow's line through points (0..1 of the box), its head at the last. */
export function arrow(g: Ctx, pts: [number, number][], w: number, col: string) {
    const [x1, y1] = pts[pts.length - 1], [x0, y0] = pts[pts.length - 2], a = Math.atan2(y1 - y0, x1 - x0), c = Math.cos(a), s = Math.sin(a), h = w * 2;
    g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'butt';
    g.beginPath();
    pts.forEach(([x, y], i) => (i === pts.length - 1 ? g.lineTo(x - c * h * 0.8, y - s * h * 0.8) : g.lineTo(x, y)));
    g.stroke();
    g.fillStyle = col; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - c * h - s * h * 0.8, y1 - s * h + c * h * 0.8); g.lineTo(x1 - c * h + s * h * 0.8, y1 - s * h - c * h * 0.8); g.fill();
}

/** A road's way through a roundabout, for a direction sign: in from below and out to `way`. */
export function through(g: Ctx, x: number, y: number, s: number, way: 'left' | 'ahead' | 'right', col: string) {
    const w = s * 0.12;
    if (way === 'ahead') arrow(g, [[x, y + s * 0.5], [x, y + s * 0.2], [x - s * 0.16, y + s * 0.05], [x - s * 0.16, y - s * 0.05], [x, y - s * 0.16], [x, y - s * 0.5]], w, col);
    else {
        const k = way === 'left' ? -1 : 1;
        arrow(g, [[x + (k < 0 ? s * 0.16 : 0), y + s * 0.5], [x + (k < 0 ? s * 0.16 : 0), y - s * 0.05], [x + k * s * 0.14, y - s * 0.22], [x + k * s * 0.5, y - s * 0.22]], w, col);
    }
}

/** A lorry, as on the signs to the works. */
export function lorry(g: Ctx, x: number, y: number, w: number, col: string) {
    const h = w * 0.5;
    g.fillStyle = col;
    g.fillRect(x, y, w * 0.62, h * 0.72); g.fillRect(x + w * 0.66, y + h * 0.2, w * 0.3, h * 0.52);
    for (const k of [0.2, 0.8]) { g.beginPath(); g.arc(x + w * k, y + h * 0.8, h * 0.2, 0, 7); g.fill(); }
}

/** A round yellow sign with a red rim: the speed limit. */
export const speed = (kmh: string): Board => ({
    w: 0.64, h: 0.64, disc: true, paint: (g, W) => {
        const c = W / 2;
        for (const [r, col] of [[c, INK.yellow], [c * 0.97, INK.red], [c * 0.74, INK.yellow]] as const) { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }
        word(g, kmh, c, c, W * 0.42, INK.black, W * 0.6, 700);
    },
});

/** A round blue sign with white arrows: keep to the right, or either side. */
export const keep = (both: boolean): Board => ({
    w: 0.62, h: 0.62, disc: true, paint: (g, W) => {
        const c = W / 2;
        for (const [r, col] of [[c, INK.white], [c * 0.94, INK.blue]] as const) { g.fillStyle = col; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); }
        if (both) for (const s of [-1, 1]) arrow(g, [[c + s * W * 0.04, c - W * 0.16], [c + s * W * 0.3, c + W * 0.12]], W * 0.1, INK.white);
        else arrow(g, [[c - W * 0.24, c - W * 0.24], [c + W * 0.25, c + W * 0.25]], W * 0.11, INK.white);
    },
});
