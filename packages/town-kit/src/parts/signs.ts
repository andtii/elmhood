// Text signs: shop names, window decals, painted murals.
// Each sign is drawn once on a canvas and mapped onto a strip that follows a path along a facade
// (two points for a flat sign, more for one that bends round a corner). All the signs of one
// building go in one texture and one mesh (two, when some are boards and some letters on the wall):
// a draw call each would be what a tablet can't afford (AGENTS.md, section 29).
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';

type V3 = readonly [number, number, number];

export type SignStyle = {
    /** background colour, or null for a transparent sign (letters on the wall or glass) */
    bg?: string | null;
    fg?: string;
    /** CSS font family and weight */
    font?: string;
    weight?: string;
    italic?: boolean;
    /** lines of text, each with its share of the height (default: equal) */
    lines?: { text: string; size?: number; fg?: string }[];
    /** letter spacing in em */
    spacing?: number;
    /** draw something else instead of / after the text */
    draw?: (c: CanvasRenderingContext2D, w: number, h: number) => void;
};

/** Px per metre; signs are small, so this keeps textures at most 1024 wide. */
const PPM = 160;

/** Between two signs on a sheet (pixels), so one's edge doesn't show on the next from far off. */
const GAP = 8;
const SHEET = 2048;

type Packed = { at: { sheet: number; x: number; y: number }[]; sheets: [number, number][] };

/** Where pictures of these sizes go on sheets, and how large each sheet is: of the widths tried, the
 *  one that leaves least empty. Pure. */
export function packSheets(sizes: readonly (readonly [number, number])[]): Packed {
    const widest = Math.max(...sizes.map(([w]) => w));
    let best: Packed | null = null, least = Infinity;
    // (a row ends where a sign does: steps of 32 are near enough)
    for (let wide = widest; wide <= Math.max(widest, SHEET); wide += 32) {
        const p = rows(sizes, wide), area = p.sheets.reduce((a, [w, h]) => a + w * h, 0);
        if (area < least) { least = area; best = p; }
    }
    return best!;
}

/** On sheets `wide` across, the tall ones first. Each goes in the first row with room for it, under
 *  the last one there if that is low enough. */
function rows(sizes: readonly (readonly [number, number])[], wide: number): Packed {
    const at: Packed['at'] = [], sheets: Packed['sheets'] = [];
    /** where the next one goes: at x, on top of what is `used` of the row's height, in a column `w` wide */
    type Row = { sheet: number; y: number; h: number; x: number; column: { x: number; w: number; used: number } };
    const all: Row[] = [];
    for (const i of sizes.map((_, i) => i).sort((a, b) => sizes[b]![1] - sizes[a]![1] || sizes[b]![0] - sizes[a]![0] || a - b)) {
        const [w, h] = sizes[i]!;
        let r = all.find(({ column: c, h: high }) => w <= c.w && c.used + h <= high);
        if (r) { at[i] = { sheet: r.sheet, x: r.column.x, y: r.y + r.column.used }; r.column.used += h + GAP; }
        else {
            r = all.find((r) => r.x + w <= wide);
            if (!r) {
                const last = all[all.length - 1], y = last ? last.y + last.h + GAP : 0, fits = !!last && y + h <= SHEET;
                if (!fits) sheets.push([0, 0]);
                all.push(r = { sheet: sheets.length - 1, y: fits ? y : 0, h, x: 0, column: { x: 0, w: 0, used: 0 } });
            }
            at[i] = { sheet: r.sheet, x: r.x, y: r.y };
            r.column = { x: r.x, w, used: h + GAP };
            r.x += w + GAP;
        }
        const of = sheets[r.sheet]!, p = at[i]!;
        of[0] = Math.max(of[0], p.x + w); of[1] = Math.max(of[1], p.y + h);
    }
    return { at, sheets };
}

type Sign = { path: V3[]; h: number; style: SignStyle; /** along the path, at each point (m) */ lens: number[]; /** pixels */ size: [number, number] };

export class Signs {
    /** Each sign a mesh of its own, for a building that lights them one by one. */
    apart = false;
    private list: Sign[] = [];
    private items: { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture }[] = [];
    private readonly made: Mesh[] = [];

    /**
     * A sign `h` metres tall whose bottom edge runs along `path` (world points, left to right as
     * seen from the front).
     */
    add(path: V3[], h: number, style: SignStyle) {
        if (typeof document === 'undefined') return;
        const lens = [0];
        for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
        const L = lens[lens.length - 1];
        const scale = Math.min(PPM, 1024 / L, 512 / h);
        this.list.push({ path, h, style, lens, size: [Math.max(16, Math.round(L * scale)), Math.max(16, Math.round(h * scale))] });
    }

    /** What to draw them with: made when asked for, of the signs added so far. */
    get meshes(): Mesh[] {
        const list = this.list;
        this.list = [];
        if (this.apart) for (const s of list) this.make([s]);
        // (boards are drawn before what can be seen through)
        else for (const board of [true, false]) this.make(list.filter((s) => !!s.style.bg === board));
        return this.made;
    }

    private make(list: Sign[]) {
        if (!list.length) return;
        const { at, sheets } = packSheets(list.map((s) => s.size));
        sheets.forEach(([W, H], k) => {
            const canvas = document.createElement('canvas');
            canvas.width = W; canvas.height = H;
            const c = canvas.getContext('2d');
            if (!c) return;
            const on = list.map((s, i) => ({ s, at: at[i]! })).filter((e) => e.at.sheet === k);
            const pos: number[] = [], uv: number[] = [], idx: number[] = [];
            for (const { s, at: { x, y } } of on) {
                drawSign(c, s.style, x, y, ...s.size);
                const first = pos.length / 3, L = s.lens[s.lens.length - 1], v0 = 1 - (y + s.size[1]) / H, v1 = 1 - y / H;
                s.path.forEach((p, i) => {
                    pos.push(p[0], p[1], p[2], p[0], p[1] + s.h, p[2]);
                    const u = (x + (s.lens[i] / L) * s.size[0]) / W;
                    uv.push(u, v0, u, v1);
                    if (i > 0) { const b = first + (i - 1) * 2; idx.push(b, b + 2, b + 3, b, b + 3, b + 1); }
                });
            }
            const tex = new CanvasTexture(canvas);
            tex.colorSpace = SRGBColorSpace;
            tex.anisotropy = 4;
            const geo = new BufferGeometry();
            geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
            geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
            geo.setIndex(idx);
            geo.computeVertexNormals();
            // how low the tallest of them is, for when they are too far off to be seen (apps/client/src/world/lod.ts)
            geo.userData.narrow = Math.max(...on.map(({ s }) => Math.min(s.h, s.lens[s.lens.length - 1])));
            const board = !!on[0]!.s.style.bg;
            const mat = new MeshStandardMaterial({ map: tex, transparent: !board, alphaTest: board ? 0 : 0.05, roughness: 0.75, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
            const mesh = new Mesh(geo, mat);
            mesh.receiveShadow = true;
            this.items.push({ geo, mat, tex });
            this.made.push(mesh);
        });
    }

    dispose() {
        for (const { geo, mat, tex } of this.items) { geo.dispose(); mat.dispose(); tex.dispose(); }
    }
}

/** Draws a sign `cw` x `ch` pixels large at (x, y) on a sheet, and nothing outside it but its board's colour. */
function drawSign(c: CanvasRenderingContext2D, style: SignStyle, x: number, y: number, cw: number, ch: number) {
    c.save();
    c.translate(x, y);
    if (style.bg) { c.fillStyle = style.bg; c.fillRect(-GAP / 2, -GAP / 2, cw + GAP, ch + GAP); }
    c.beginPath(); c.rect(0, 0, cw, ch); c.clip();
    const lines = style.lines ?? [];
    const total = lines.reduce((s, l) => s + (l.size ?? 1), 0);
    let y0 = 0;
    for (const l of lines) {
        const lh = (ch * (l.size ?? 1)) / total;
        let px = lh * 0.78;
        const font = (p: number) => `${style.italic ? 'italic ' : ''}${style.weight ?? '700'} ${p}px ${style.font ?? 'Helvetica, Arial, sans-serif'}`;
        c.font = font(px);
        (c as unknown as { letterSpacing: string }).letterSpacing = `${(style.spacing ?? 0) * px}px`;
        const tw = c.measureText(l.text).width;
        if (tw > cw * 0.94) { px *= (cw * 0.94) / tw; c.font = font(px); (c as unknown as { letterSpacing: string }).letterSpacing = `${(style.spacing ?? 0) * px}px`; }
        c.fillStyle = l.fg ?? style.fg ?? '#ffffff';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(l.text, cw / 2, y0 + lh / 2 + px * 0.04);
        y0 += lh;
    }
    style.draw?.(c, cw, ch);
    c.restore();
}
