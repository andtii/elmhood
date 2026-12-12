// The basket's shape (its measurements: BASKET in @elmhood/town-kit): the galvanised pole and wire
// tray, the yellow rack and band with the text on it, and one link of chain. Near by every wire is
// round; far off it has three sides. The band's text is drawn here from the owner's photo.
import { BufferAttribute, BufferGeometry, CanvasTexture, Float32BufferAttribute, RepeatWrapping, SRGBColorSpace } from 'three';
import { BASKET as B } from '@elmhood/town-kit';

type P = [number, number, number];
const TAU = Math.PI * 2;

/** Triangles with round wires' smooth normals. */
class Wires {
    private pos: number[] = []; private nor: number[] = []; private idx: number[] = [];
    constructor(private sides: number) {}

    /** A wire of radius `r` along `pts`; `closed`: its end meets its start. */
    wire(pts: P[], r: number, closed = false) {
        const n = pts.length, s = this.sides, base = this.pos.length / 3;
        let ux = 0, uy = 1, uz = 0;
        for (let i = 0; i < n; i++) {
            const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!, p = pts[i]!;
            let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
            const l = Math.hypot(dx, dy, dz) || 1;
            dx /= l; dy /= l; dz /= l;
            // carry the same "up" along, so the wire doesn't twist
            if (i === 0 && Math.abs(dy) > 0.9) { ux = 1; uy = 0; }
            const k = ux * dx + uy * dy + uz * dz;
            ux -= k * dx; uy -= k * dy; uz -= k * dz;
            const ul = Math.hypot(ux, uy, uz) || 1;
            ux /= ul; uy /= ul; uz /= ul;
            const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
            for (let j = 0; j < s; j++) {
                const c = Math.cos((j / s) * TAU), q = Math.sin((j / s) * TAU), nx = ux * c + vx * q, ny = uy * c + vy * q, nz = uz * c + vz * q;
                this.pos.push(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r);
                this.nor.push(nx, ny, nz);
            }
        }
        for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < s; j++) {
            const a = base + i * s + j, b = base + i * s + ((j + 1) % s), c = base + ((i + 1) % n) * s + j, d = base + ((i + 1) % n) * s + ((j + 1) % s);
            this.idx.push(a, b, c, b, d, c);
        }
    }
    /** A level ring round the pole. */
    ring(r: number, y: number, wire: number, n: number) {
        this.wire(Array.from({ length: n }, (_, i): P => [r * Math.cos((i / n) * TAU), y, r * Math.sin((i / n) * TAU)]), wire, true);
    }
    /** A level disc facing up. */
    lid(r: number, y: number, n: number) {
        const base = this.pos.length / 3;
        this.pos.push(0, y, 0); this.nor.push(0, 1, 0);
        for (let i = 0; i < n; i++) { this.pos.push(r * Math.cos((i / n) * TAU), y, r * Math.sin((i / n) * TAU)); this.nor.push(0, 1, 0); }
        for (let i = 0; i < n; i++) this.idx.push(base, base + 1 + ((i + 1) % n), base + 1 + i);
    }
    geometry() {
        const g = new BufferGeometry();
        g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
        g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
        g.setIndex(new BufferAttribute(this.pos.length / 3 > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
        g.computeBoundingSphere();
        return g;
    }
}

/** The galvanised steel: pole, tray, and the two rings the chains end in. */
export function steelShape(near: boolean): BufferGeometry {
    const w = new Wires(near ? 7 : 3), n = near ? 42 : 14, wire = near ? 0.004 : 0.0055;
    const post = new Wires(near ? 16 : 6);
    post.wire([[0, -0.3, 0], [0, B.top - 0.02, 0]], B.poleR);
    // the hub the spokes are welded to
    post.wire([[0, B.floor - 0.03, 0], [0, B.floor + 0.045, 0]], B.poleR + 0.004);
    w.ring(B.rimR, B.rim, wire, n);
    w.ring((B.rimR + B.floorR) / 2, (B.rim + B.floor) / 2 + 0.01, wire, n);
    w.ring(B.floorR - 0.015, B.floor, wire, n);
    w.ring(0.17, B.floor, wire, near ? 28 : 10);
    for (let i = 0; i < B.spokes; i++) {
        const a = ((i + 0.5) / B.spokes) * TAU, c = Math.cos(a), s = Math.sin(a), at = (r: number, y: number): P => [c * r, y, s * r];
        // one wire: out from the hub, a bend, up the side, and hooked over the rim
        const out = B.rimR + wire * 2;
        w.wire(near
            ? [at(B.poleR, B.floor - 0.008), at(B.floorR - 0.022, B.floor - 0.008), at(B.floorR - 0.004, B.floor - 0.002), at(B.floorR + 0.006, B.floor + 0.018), at(out, B.rim - 0.008), at(out - 0.002, B.rim + 0.006), at(B.rimR, B.rim + 0.011), at(B.rimR - 0.011, B.rim + 0.004), at(B.rimR - 0.013, B.rim - 0.03)]
            : [at(B.poleR, B.floor - 0.008), at(B.floorR, B.floor - 0.004), at(out, B.rim)], wire);
    }
    if (near) {
        w.ring(B.outer.endR, B.outer.endY, 0.002, 20);
        w.ring(B.inner.endR, B.inner.endY, 0.002, 20);
    }
    return join(post.geometry(), w.geometry());
}

/** The yellow rack inside the band: a pair of wires from the pole for every two strands, and the cap. */
export function rackShape(near: boolean): BufferGeometry {
    const w = new Wires(near ? 6 : 3), post = new Wires(near ? 16 : 6);
    post.wire([[0, B.band0 + 0.02, 0], [0, B.top, 0]], B.poleR + 0.0035);
    const half = TAU / B.strands / 2;
    for (let i = 0; i < B.strands; i++) {
        const a = (i / B.strands) * TAU, at = (b: number, r: number, y: number): P => [Math.cos(b) * r, y, Math.sin(b) * r];
        // a hairpin: out low to the band, up along it, and back in
        const out = B.bandR - 0.008;
        w.wire(near
            ? [at(a, B.poleR, B.rack - 0.02), at(a, 0.1, B.outer.y + 0.006), at(a, out - 0.02, B.outer.y + 0.006), at(a, out, B.outer.y + 0.02), at(a + half * 0.5, out, B.band1 - 0.03), at(a + half, out - 0.03, B.band1 - 0.025), at(a + half, B.poleR, B.rack + 0.02)]
            : [at(a, B.poleR, B.rack), at(a, out, B.outer.y + 0.01)], 0.0035);
    }
    if (near) w.ring(B.inner.r, B.inner.y + 0.004, 0.003, 28);
    return join(post.geometry(), w.geometry());
}

/** The pole's black cap. */
export function capShape(): BufferGeometry {
    const w = new Wires(14);
    w.wire([[0, B.top - 0.002, 0], [0, B.top + 0.006, 0]], B.poleR + 0.004);
    w.lid(B.poleR + 0.004, B.top + 0.006, 14);
    return w.geometry();
}

/** The band: a ring standing on edge, its picture once round; the middle of a text at angle 0 (−z). */
export function bandShape(n: number): BufferGeometry {
    const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
    // outside, inside (plain yellow: the picture's top edge), and the rolled edges between them
    const side = (r: number, out: number) => {
        const base = pos.length / 3;
        for (let i = 0; i <= n; i++) {
            const a = (i / n) * TAU, x = Math.sin(a), z = -Math.cos(a);
            for (const k of [0, 1]) {
                pos.push(x * r, k ? B.band1 : B.band0, z * r);
                nor.push(x * out, 0, z * out);
                // seen from outside the text runs left to right against the angle's way round
                uv.push(1.25 - i / n, out > 0 ? k : 0.985);
            }
        }
        for (let i = 0; i < n; i++) {
            const o = base + i * 2;
            if (out > 0) idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); else idx.push(o, o + 2, o + 1, o + 2, o + 3, o + 1);
        }
    };
    const edge = (y: number, up: number) => {
        const base = pos.length / 3;
        for (let i = 0; i <= n; i++) {
            const a = (i / n) * TAU, x = Math.sin(a), z = -Math.cos(a);
            for (const r of [B.bandR - 0.004, B.bandR]) { pos.push(x * r, y, z * r); nor.push(0, up, 0); uv.push(0, 0.985); }
        }
        for (let i = 0; i < n; i++) {
            const o = base + i * 2;
            if (up > 0) idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); else idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
        }
    };
    side(B.bandR, 1); side(B.bandR - 0.004, -1); edge(B.band1, 1); edge(B.band0, -1);
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeBoundingSphere();
    return g;
}

const YELLOW = '#f7b500', INK = '#241a10';
export const BAND_YELLOW = YELLOW;

/** The band's picture, twice round it: the shield with a basket in it, DiscGolfPark, the address. */
export function bandTexture(wide: number): CanvasTexture {
    const c = document.createElement('canvas'), h = Math.round((wide * (B.band1 - B.band0)) / (TAU * B.bandR));
    c.width = wide; c.height = h;
    const g = c.getContext('2d');
    if (g) {
        g.fillStyle = YELLOW; g.fillRect(0, 0, wide, h);
        const half = wide / 2;
        for (const x0 of [0, half]) {
            g.save();
            // in units of the band's height: the text's middle in the middle of its half
            g.translate(x0 + half / 2, 0); g.scale(h, h);
            g.fillStyle = g.strokeStyle = INK;
            g.lineJoin = 'round';
            // the shield
            g.save();
            g.translate(-1.62, 0.5); g.scale(0.82, 0.82);
            const shield = (k: number) => { g.beginPath(); g.moveTo(-0.3 * k, -0.4 * k); g.quadraticCurveTo(-0.12 * k, -0.38 * k, 0, -0.5 * k); g.quadraticCurveTo(0.12 * k, -0.38 * k, 0.3 * k, -0.4 * k); g.lineTo(0.3 * k, 0.06 * k); g.quadraticCurveTo(0.28 * k, 0.32 * k, 0, 0.5 * k); g.quadraticCurveTo(-0.28 * k, 0.32 * k, -0.3 * k, 0.06 * k); g.closePath(); };
            g.lineWidth = 0.045; shield(1); g.stroke();
            // the basket on it
            g.beginPath(); g.moveTo(-0.14, -0.25); g.lineTo(0.14, -0.25); g.lineTo(0.14, -0.18); g.lineTo(0.12, -0.18); g.lineTo(0.07, -0.02); g.lineTo(0.15, -0.02); g.lineTo(0.12, 0.1); g.lineTo(0.022, 0.1); g.lineTo(0.016, 0.34); g.lineTo(-0.016, 0.34); g.lineTo(-0.022, 0.1); g.lineTo(-0.12, 0.1); g.lineTo(-0.15, -0.02); g.lineTo(-0.07, -0.02); g.lineTo(-0.12, -0.18); g.lineTo(-0.14, -0.18); g.closePath(); g.fill();
            g.restore();
            // the name, as wide as on the photo whatever serif the device has
            const write = (t: string, font: string, size: number, x: number, y: number, w: number, right = false) => {
                g.save();
                g.translate(x, y); g.scale(size / 100, size / 100);
                g.font = font;
                g.textBaseline = 'alphabetic';
                const m = g.measureText(t).width || 1;
                g.scale(((w / size) * 100) / m, 1);
                g.fillText(t, right ? -m : 0, 0);
                g.restore();
            };
            write('DiscGolfPark', 'italic 900 100px Rockwell, "Roboto Slab", "Bookman Old Style", Georgia, "Noto Serif", serif', 0.52, -1.28, 0.62, 2.98);
            write('®', '700 100px Arial, sans-serif', 0.1, 1.72, 0.3, 0.08);
            write('www.discgolfpark.net', '600 100px "Open Sans", "Segoe UI", Verdana, Arial, sans-serif', 0.17, 1.66, 0.86, 1.62, true);
            g.restore();
        }
    }
    const t = new CanvasTexture(c);
    t.wrapS = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
}

/** A link of 5 mm long-link chain along +y, flat in x, its inside from 0 to the pitch. */
export function linkShape(round: number, sides: number): BufferGeometry {
    const w = new Wires(sides), r = B.wire / 2, across = 0.0078, half = B.pitch / 2 + r, pts: P[] = [];
    for (let i = 0; i < round; i++) {
        const a = ((i + 0.5) / round) * TAU, c = Math.cos(a), s = Math.sin(a);
        pts.push([across * c, B.pitch / 2 + Math.sign(s) * (half - across) + across * s, 0]);
    }
    w.wire(pts, r, true);
    return w.geometry();
}

/** All the strands as thin wires through their nodes: for a basket far off, whose chains hang still. */
export function strandsShape(p: Float64Array, strands: { from: number; links: number }[]): BufferGeometry {
    const w = new Wires(3);
    for (const s of strands) {
        const pts: P[] = [];
        for (let i = 0; i <= s.links; i += i + 3 > s.links && i < s.links ? s.links - i : 3) { const o = (s.from + i) * 3; pts.push([p[o]!, p[o + 1]!, p[o + 2]!]); }
        w.wire(pts, 0.0065);
    }
    return w.geometry();
}

function join(a: BufferGeometry, b: BufferGeometry): BufferGeometry {
    const g = new BufferGeometry(), n = a.attributes.position!.count;
    for (const k of ['position', 'normal'] as const) {
        const x = a.attributes[k]!.array, y = b.attributes[k]!.array, out = new Float32Array(x.length + y.length);
        out.set(x); out.set(y, x.length);
        g.setAttribute(k, new BufferAttribute(out, 3));
    }
    g.setIndex([...a.index!.array, ...Array.from(b.index!.array, (i) => i + n)]);
    g.computeBoundingSphere();
    a.dispose(); b.dispose();
    return g;
}
