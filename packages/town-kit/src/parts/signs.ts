// Text signs: shop names, window decals, painted murals.
// Each sign is drawn once on a canvas and mapped onto a strip that follows a path along a facade
// (two points for a flat sign, more for one that bends round a corner). Cheap: one small texture
// and a few triangles per sign; but each is a draw call of its own, so keep to the signs that matter.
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

export class Signs {
    private items: { geo: BufferGeometry; mat: MeshStandardMaterial; tex: CanvasTexture }[] = [];
    readonly meshes: Mesh[] = [];

    /**
     * A sign `h` metres tall whose bottom edge runs along `path` (world points, left to right as
     * seen from the front), with `up` as its height direction (default straight up).
     */
    add(path: V3[], h: number, style: SignStyle) {
        if (typeof document === 'undefined') return;
        const lens = [0];
        for (let i = 1; i < path.length; i++) lens.push(lens[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]));
        const L = lens[lens.length - 1];
        const scale = Math.min(PPM, 1024 / L, 512 / h);
        const cw = Math.max(16, Math.round(L * scale)), chh = Math.max(16, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw; canvas.height = chh;
        const c = canvas.getContext('2d');
        if (!c) return;
        if (style.bg) { c.fillStyle = style.bg; c.fillRect(0, 0, cw, chh); }
        const lines = style.lines ?? [];
        const total = lines.reduce((s, l) => s + (l.size ?? 1), 0);
        let y0 = 0;
        for (const l of lines) {
            const lh = (chh * (l.size ?? 1)) / total;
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
        style.draw?.(c, cw, chh);
        const tex = new CanvasTexture(canvas);
        tex.colorSpace = SRGBColorSpace;
        tex.anisotropy = 4;
        const pos: number[] = [], uv: number[] = [], idx: number[] = [];
        path.forEach((p, i) => {
            pos.push(p[0], p[1], p[2], p[0], p[1] + h, p[2]);
            const u = lens[i] / L;
            uv.push(u, 0, u, 1);
            if (i > 0) { const b = (i - 1) * 2; idx.push(b, b + 2, b + 3, b, b + 3, b + 1); }
        });
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mat = new MeshStandardMaterial({ map: tex, transparent: !style.bg, alphaTest: style.bg ? 0 : 0.05, roughness: 0.75, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
        const mesh = new Mesh(geo, mat);
        mesh.receiveShadow = true;
        this.items.push({ geo, mat, tex });
        this.meshes.push(mesh);
    }

    dispose() {
        for (const { geo, mat, tex } of this.items) { geo.dispose(); mat.dispose(); tex.dispose(); }
    }
}
