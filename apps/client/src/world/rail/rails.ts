// A tile's rails: their profile in full near the camera, and from farther off, where the whole rail
// is two or three pixels high, only its sides and its top (a fifth of the triangles; a station yard
// has five kilometres of rail). In pieces of track, like the sleepers, so what is behind the camera
// isn't drawn either.
import { BufferAttribute, BufferGeometry, LOD, Mesh, MeshStandardMaterial } from 'three';

/** A place along a track: the top of the rail in the middle of it, and which way the track runs. */
export type Section = { x: number; y: number; z: number; tx: number; tz: number; s: number };

export const RAIL_H = 0.172;                  // UIC60
export const GAUGE = 1.435;
export const RAIL_C = GAUGE / 2 + 0.036;      // rail centre from track centre (head 72 mm wide)
export const railMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.35 });
type Colour = readonly [number, number, number];
const TOP: Colour = [0.78, 0.77, 0.75], HEAD: Colour = [0.5, 0.44, 0.39], WEB: Colour = [0.42, 0.31, 0.24];

// UIC60-ish rail cross-section: [lateral, height above rail foot], foot -> head -> foot
const PROFILE: [number, number][] = [
    [-0.075, 0], [-0.075, 0.011], [-0.0085, 0.035], [-0.0085, 0.125], [-0.036, 0.135], [-0.036, 0.163],
    [-0.028, RAIL_H], [0.028, RAIL_H], [0.036, 0.163], [0.036, 0.135], [0.0085, 0.125], [0.0085, 0.035], [0.075, 0.011], [0.075, 0],
];
/** The same from farther off: the foot still shows beside the head from above. */
const PLAIN: [number, number][] = [[-0.06, 0], [-0.034, RAIL_H], [0.034, RAIL_H], [0.06, 0]];

/** m: how long a piece is, and how far off its middle is when it is drawn plain. */
const PIECE = 50, FAR = 90;

/** Flat faces between two sections, four vertices each. */
class Faces {
    private pos: number[] = [];
    private nrm: number[] = [];
    private col: number[] = [];
    private index: number[] = [];

    /** A strip of the rail from `A` to `B`, `c` m beside the middle of the track: between two points of the profile. */
    strip(A: Section, B: Section, c: number, [u0, v0]: [number, number], [u1, v1]: [number, number], c0: Colour, c1: Colour) {
        // outwards: the profile goes up its -u side, over the top and down the other
        const l = Math.hypot(v1 - v0, u1 - u0) || 1, nu = -(v1 - v0) / l, nv = (u1 - u0) / l;
        const n = [-A.tz * nu, nv, A.tx * nu], k = this.pos.length / 3;
        for (const S of [A, B]) for (const [u, v, q] of [[u0, v0, c0], [u1, v1, c1]] as const) {
            this.pos.push(S.x - S.tz * (c + u), S.y - RAIL_H + v, S.z + S.tx * (c + u));
            this.nrm.push(Math.round(n[0]! * 127), Math.round(n[1]! * 127), Math.round(n[2]! * 127), 0);
            this.col.push(q[0], q[1], q[2]);
        }
        // k, k+1: A's two points, k+2, k+3: B's; wound so that the triangles face along the normal
        const [a0, a1, b0] = [0, 1, 2].map((i) => this.pos.slice((k + i) * 3, (k + i) * 3 + 3)) as [number[], number[], number[]];
        const ex = b0[0]! - a0[0]!, ey = b0[1]! - a0[1]!, ez = b0[2]! - a0[2]!, fx = a1[0]! - a0[0]!, fy = a1[1]! - a0[1]!, fz = a1[2]! - a0[2]!;
        const flip = (ey * fz - ez * fy) * n[0]! + (ez * fx - ex * fz) * n[1]! + (ex * fy - ey * fx) * n[2]! < 0;
        if (flip) this.index.push(k, k + 1, k + 3, k, k + 3, k + 2); else this.index.push(k, k + 3, k + 1, k, k + 2, k + 3);
    }

    /** With every place given from (x, y, z). */
    geometry(x: number, y: number, z: number): BufferGeometry {
        const g = new BufferGeometry(), pos = new Float32Array(this.pos.length);
        for (let i = 0; i < pos.length; i += 3) { pos[i] = this.pos[i]! - x; pos[i + 1] = this.pos[i + 1]! - y; pos[i + 2] = this.pos[i + 2]! - z; }
        g.setAttribute('position', new BufferAttribute(pos, 3));
        g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.nrm), 4, true));
        // three numbers, not four: with an alpha the rails would need a shader of their own
        g.setAttribute('color', new BufferAttribute(Float32Array.from(this.col), 3));
        g.setIndex(new BufferAttribute(pos.length / 3 > 65535 ? Uint32Array.from(this.index) : Uint16Array.from(this.index), 1));
        g.computeBoundingSphere();
        return g;
    }
}

type Piece = { full: Faces; plain: Faces; x: number; y: number; z: number; n: number };

/** The rails of any stretch of line: `track` for each pair of places along it, then `build`. */
export class Rails {
    private pieces = new Map<string, Piece>();

    /** Both rails of a track from `A` to `B`. */
    track(A: Section, B: Section) {
        for (const side of [-1, 1]) this.add(A, B, side * RAIL_C);
    }

    /** A rail from `A` to `B`, `c` m beside the middle of the track. */
    add(A: Section, B: Section, c: number) {
        const x = (A.x + B.x) / 2, z = (A.z + B.z) / 2, key = `${Math.floor(x / PIECE)},${Math.floor(z / PIECE)}`;
        let p = this.pieces.get(key);
        if (!p) this.pieces.set(key, p = { full: new Faces(), plain: new Faces(), x: 0, y: 0, z: 0, n: 0 });
        p.x += x; p.y += (A.y + B.y) / 2; p.z += z; p.n++;
        for (let j = 0; j + 1 < PROFILE.length; j++) {
            const colour = j === 6 ? TOP : j >= 4 && j <= 8 ? HEAD : WEB;
            p.full.strip(A, B, c, PROFILE[j]!, PROFILE[j + 1]!, colour, colour);
        }
        p.plain.strip(A, B, c, PLAIN[0]!, PLAIN[1]!, WEB, HEAD);
        p.plain.strip(A, B, c, PLAIN[1]!, PLAIN[2]!, TOP, TOP);
        p.plain.strip(A, B, c, PLAIN[2]!, PLAIN[3]!, HEAD, WEB);
    }

    /** What to draw; what to let go of later goes `into`. */
    build(into: { dispose(): void }[]): LOD[] {
        return [...this.pieces.values()].map((p) => {
            const lod = new LOD(), x = p.x / p.n, y = p.y / p.n, z = p.z / p.n;
            lod.position.set(x, y, z);
            lod.name = 'rails';
            [p.full, p.plain].forEach((f, i) => {
                const g = f.geometry(x, y, z), m = new Mesh(g, railMaterial);
                m.name = 'rails';
                m.receiveShadow = true;
                lod.addLevel(m, i * FAR);
                into.push(g);
            });
            return lod;
        });
    }
}
