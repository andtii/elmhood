import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { Wall } from '../hand.ts';
import type { V3 } from '../mesh-builder.ts';

export type SignOptions = {
    text: string;
    fg: string;
    /** the board's colour; left out: letters standing on the wall */
    bg?: string;
    font?: string; weight?: string; italic?: boolean;
    /** a mark before the text */
    dot?: string;
};

const SHEET = 1024;
/** A sign's height on the sheet, and the gap between signs (pixels). */
const ROW = 64, GAP = 4;

/** Where signs of these widths go on a sheet, row by row, and how large it is: no larger than they
 *  need (a sheet of 1024 x 1024 is 5 MB, and the town has dozens). null: no room. Pure. */
export function packSigns(widths: readonly number[]): { at: ([number, number] | null)[]; width: number; height: number } {
    let x = 0, y = 0, width = 1, height = 1;
    const at = widths.map((w): [number, number] | null => {
        if (x && x + w > SHEET) { x = 0; y += ROW + GAP; }
        if (y + ROW > SHEET) return null;
        const p: [number, number] = [x, y];
        x += w + GAP;
        width = Math.max(width, p[0] + w); height = y + ROW;
        return p;
    });
    return { at, width, height };
}

/** All the signs of one building (or of a tile's furniture): one texture, one mesh, one draw call. Room for 30: the rest are left out. */
export class SignSheet {
    private list: { path: [V3, V3]; h: number; o: SignOptions }[] = [];
    private made: { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture } | null = null;

    /** A sign `h` metres tall whose bottom edge runs from `left` to `right` (seen from the front). */
    add(left: V3, right: V3, h: number, o: SignOptions) { this.list.push({ path: [left, right], h, o }); }
    /** A sign on wall w, centred at a, its bottom at y, `out` in front. */
    on(w: Wall, a: number, y: number, wd: number, h: number, out: number, o: SignOptions) {
        this.add(w.at(a - wd / 2, y, out), w.at(a + wd / 2, y, out), h, o);
    }

    build(): Mesh | null {
        if (typeof document === 'undefined' || !this.list.length) return null;
        const canvas = document.createElement('canvas');
        const wide = 508;
        const size = this.list.map(({ path: [l, r], h }) => Math.min(wide, Math.max(24, Math.round(((Math.hypot(r[0] - l[0], r[2] - l[2]) || 1) / h) * ROW))));
        const { at, width: W, height: H } = packSigns(size);
        canvas.width = W; canvas.height = H;
        const c = canvas.getContext('2d');
        if (!c) return null;
        const pos: number[] = [], uv: number[] = [], idx: number[] = [];
        const rowH = ROW;
        this.list.forEach(({ path: [l, r], h, o }, i) => {
            if (!at[i]) return;
            const [x, y] = at[i], w = size[i];
            if (o.bg) { c.fillStyle = o.bg; c.fillRect(x, y, w, rowH); }
            let tx = x, tw = w;
            if (o.dot) { c.fillStyle = o.dot; c.beginPath(); c.arc(x + rowH * 0.55, y + rowH / 2, rowH * 0.32, 0, Math.PI * 2); c.fill(); tx += rowH * 0.95; tw -= rowH * 0.95; }
            let px = 44;
            const font = () => { c.font = `${o.italic ? 'italic ' : ''}${o.weight ?? '700'} ${px}px ${o.font ?? 'Helvetica, Arial, sans-serif'}`; };
            font();
            const want = c.measureText(o.text).width;
            if (want > tw * 0.92) { px *= (tw * 0.92) / want; font(); }
            c.fillStyle = o.fg; c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(o.text, tx + tw / 2, y + rowH / 2 + px * 0.04);
            const b = pos.length / 3;
            pos.push(...l, ...r, r[0], r[1] + h, r[2], l[0], l[1] + h, l[2]);
            const u0 = x / W, u1 = (x + w) / W, v0 = 1 - (y + rowH) / H, v1 = 1 - y / H;
            uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
            idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
        });
        const tex = new CanvasTexture(canvas);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 4;
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mat = new MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.3, roughness: 0.75, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
        this.made = { geo, mat, tex };
        const mesh = new Mesh(geo, mat);
        mesh.receiveShadow = true;
        mesh.name = 'signs';
        return mesh;
    }
    dispose() { if (this.made) { this.made.geo.dispose(); this.made.mat.dispose(); this.made.tex.dispose(); } }
}
