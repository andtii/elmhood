// A tile's rails: their profile in full near the camera, and from farther off, where the whole rail
// is two or three pixels high, only its sides and its top (a fifth of the triangles; a station yard
// has five kilometres of rail). In pieces of track, like the sleepers, so what is behind the camera
// isn't drawn either.
import { BufferAttribute, BufferGeometry, LOD, Mesh, MeshStandardMaterial, Vector3, type Camera } from 'three';
import { letGo } from '../letGo.ts';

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

/** A rail from one place to the next, so far beside the middle of the track (m). */
type Run = [A: Section, B: Section, c: number];

function full(f: Faces, [A, B, c]: Run) {
    for (let j = 0; j + 1 < PROFILE.length; j++) {
        const colour = j === 6 ? TOP : j >= 4 && j <= 8 ? HEAD : WEB;
        f.strip(A, B, c, PROFILE[j]!, PROFILE[j + 1]!, colour, colour);
    }
}
function plain(f: Faces, [A, B, c]: Run) {
    f.strip(A, B, c, PLAIN[0]!, PLAIN[1]!, WEB, HEAD);
    f.strip(A, B, c, PLAIN[1]!, PLAIN[2]!, TOP, TOP);
    f.strip(A, B, c, PLAIN[2]!, PLAIN[3]!, HEAD, WEB);
}
const geometry = (runs: readonly Run[], draw: typeof full, at: Vector3) => {
    const f = new Faces();
    for (const r of runs) draw(f, r);
    return f.geometry(at.x, at.y, at.z);
};

/** In a piece's place until its full rails are made: nothing to see, but the same kind of vertices,
 *  so the shader compiled ahead for it (shadersAhead.ts) is the one the rails are drawn with. */
const O: Section = { x: 0, y: 0, z: 0, tx: 0, tz: 1, s: 0 };
const nothing = geometry([[O, O, 0]], plain, new Vector3());
/** ms between two pieces made in full (a millisecond or two each): one a frame. */
const BREATH = 10;
let last = -Infinity;
const cam = new Vector3(), back = new Vector3();

/** 50 m of track. Its full rails are made the first time somebody looks at them from near by: most
 *  of a yard's never are, and the page would keep them. Until then it is plain. */
class Piece extends LOD {
    private near = this.mesh(nothing);
    private far: Mesh;
    private made = false;

    constructor(private runs: readonly Run[]) {
        super();
        for (const [A, B] of runs) this.position.add(cam.set(A.x + B.x, A.y + B.y, A.z + B.z));
        this.position.divideScalar(runs.length * 2);
        this.name = 'rails';
        this.far = this.mesh(geometry(runs, plain, this.position));
        this.addLevel(this.near, 0);
        this.addLevel(this.far, FAR);
    }

    private mesh(g: BufferGeometry) {
        const m = new Mesh(g, railMaterial);
        m.name = 'rails';
        m.receiveShadow = true;
        return m;
    }

    override update(camera: Camera) {
        super.update(camera);
        if (this.made || this.getCurrentLevel() !== 0) return;
        // (a camera looks along its -z)
        back.setFromMatrixColumn(camera.matrixWorld, 2);
        const behind = cam.setFromMatrixPosition(camera.matrixWorld).sub(this.position).dot(back) < -PIECE, now = performance.now();
        if (!behind && now - last > BREATH) {
            last = now;
            this.made = true;
            this.near.geometry = geometry(this.runs, full, this.position);
            // (as whoever has the piece did with the plain ones)
            if (this.far.geometry.index!.onUploadCallback !== BufferAttribute.prototype.onUploadCallback) letGo(this.near);
            this.runs = [];
        } else {
            this.near.visible = false;
            this.far.visible = true;
        }
    }

    dispose() {
        this.far.geometry.dispose();
        if (this.made) this.near.geometry.dispose();
    }
}

/** The rails of any stretch of line: `track` for each pair of places along it, then `build`. */
export class Rails {
    private pieces = new Map<string, Run[]>();

    /** Both rails of a track from `A` to `B`. */
    track(A: Section, B: Section) {
        for (const side of [-1, 1]) this.add(A, B, side * RAIL_C);
    }

    /** A rail from `A` to `B`, `c` m beside the middle of the track. */
    add(A: Section, B: Section, c: number) {
        const key = `${Math.floor((A.x + B.x) / 2 / PIECE)},${Math.floor((A.z + B.z) / 2 / PIECE)}`, runs = this.pieces.get(key);
        if (runs) runs.push([A, B, c]); else this.pieces.set(key, [[A, B, c]]);
    }

    /** What to draw; what to let go of later goes `into`. */
    build(into: { dispose(): void }[]): LOD[] {
        const all = [...this.pieces.values()].map((runs) => new Piece(runs));
        into.push(...all);
        return all;
    }
}
