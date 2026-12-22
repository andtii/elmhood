// All of a course's painted boards in one texture and one draw call: the hole signs, the course's
// banner, the entrance sign. A board is drawn into its own cell of a canvas and stood on a quad.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { V3 } from '@elmhood/town-kit';

const SIZE = 2048, COLS = 4, ROWS = 8, CW = SIZE / COLS, CH = SIZE / ROWS;

export type Paint = (c: CanvasRenderingContext2D, w: number, h: number) => void;

export class Labels {
    private readonly canvas: HTMLCanvasElement | null;
    private readonly ctx: CanvasRenderingContext2D | null;
    private n = 0;
    private readonly pos: number[] = [];
    private readonly uv: number[] = [];
    private readonly idx: number[] = [];

    constructor(rows = ROWS) {
        this.canvas = typeof document === 'undefined' ? null : document.createElement('canvas');
        if (this.canvas) { this.canvas.width = SIZE; this.canvas.height = rows * CH; }
        this.ctx = this.canvas?.getContext('2d') ?? null;
    }

    /** A board from `a` (bottom left, seen from its front) to `b` (bottom right), `h` tall, painted by `paint` (cells are 2:1). */
    add(a: V3, b: V3, h: number, paint: Paint, cells = 1) {
        const c = this.ctx;
        if (!c || this.n + cells > COLS * c.canvas.height / CH) return;
        const col = this.n % COLS, row = Math.floor(this.n / COLS);
        if (col + cells > COLS) { this.n += COLS - col; this.add(a, b, h, paint, cells); return; }
        this.n += cells;
        const w = CW * cells;
        c.save(); c.translate(col * CW, row * CH); c.beginPath(); c.rect(0, 0, w, CH); c.clip();
        paint(c, w, CH);
        c.restore();
        const u0 = (col * CW + 2) / SIZE, u1 = (col * CW + w - 2) / SIZE, v1 = 1 - (row * CH + 2) / c.canvas.height, v0 = 1 - (row * CH + CH - 2) / c.canvas.height;
        const o = this.pos.length / 3;
        this.pos.push(...a, ...b, b[0], b[1] + h, b[2], a[0], a[1] + h, a[2]);
        this.uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
        this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }

    mesh(): Mesh | null {
        if (!this.canvas || !this.pos.length) return null;
        const map = new CanvasTexture(this.canvas);
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = 4;
        const geo = new BufferGeometry();
        geo.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        geo.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
        geo.setIndex(this.idx);
        geo.computeVertexNormals();
        return new Mesh(geo, new MeshStandardMaterial({ map, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 }));
    }
}

/** A plain board: a coloured ground, a big line and smaller ones under it. */
export function board(bg: string, fg: string, big: string, small: string[] = [], accent?: string): Paint {
    return (c, w, h) => {
        c.fillStyle = bg; c.fillRect(0, 0, w, h);
        if (accent) { c.fillStyle = accent; c.fillRect(0, h - 22, w, 22); c.fillRect(0, 0, w, 10); }
        c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
        const lines = small.length;
        let size = Math.min(h * (lines ? 0.42 : 0.6), 120);
        c.font = `800 ${size}px Fredoka, Nunito, system-ui, sans-serif`;
        while (c.measureText(big).width > w * 0.9 && size > 12) { size -= 4; c.font = `800 ${size}px Fredoka, Nunito, system-ui, sans-serif`; }
        const top = lines ? h * 0.36 : h / 2;
        c.fillText(big, w / 2, top);
        small.forEach((s, i) => {
            let k = Math.min(h * 0.17, 40);
            c.font = `700 ${k}px Nunito, system-ui, sans-serif`;
            while (c.measureText(s).width > w * 0.92 && k > 10) { k -= 2; c.font = `700 ${k}px Nunito, system-ui, sans-serif`; }
            c.fillText(s, w / 2, h * (0.66 + i * 0.2));
        });
    };
}
