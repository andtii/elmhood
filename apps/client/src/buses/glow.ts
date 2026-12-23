// What a lit bus throws round it in the dark: the light from its windows on the road beside it, and on the pavement at a stop. Soft patches
// that go with the bus, as the trains' are (sky/headlights.ts): no light sources, nothing by day.
import { Color, Matrix4, Vector3 } from 'three';
import { Beams, PIECE, windowLight, windowPatch } from '../sky/headlights.ts';
import { groundUnder } from '../world/ground/groundRay.ts';

/** Drawn for a bus this near the player (m), and at most so many patches. */
export const GLOW = 70;
const MOST = 48;
/** Along each side so many; each begins so far in under the side, so that no edge of it shows, and lies so high over the road (m). */
const ALONG = 2, UNDER = 0.15, ROAD = 0.06;
/** How much of the trains' light a bus gives: its lamps are fewer and warmer. */
const LIGHT = new Color(0.55, 0.44, 0.28);
/** A pavement is looked for so far out from the side, in such steps, and is so much higher than the road (m). */
const FAR_KERB = 1.6, STEP = 0.1, KERB = 0.06;

/** Where a patch begins: how far out from the bus's middle, and how high over the road. */
export type Edge = { out: number; y: number };
/** From the kerb where there is one beside the bus, else from its side: `ground(out)` how high it is over the road so far out from the middle, null where nobody knows. */
export function edgeOf(half: number, ground: (out: number) => number | null): Edge {
    for (let out = half; out < half + FAR_KERB; out += STEP) {
        const y = ground(out);
        // (a step up, and no wall or seat)
        if (y !== null && y > KERB && y < 0.4) return { out: out + 0.03, y: y + 0.02 };
    }
    return { out: half - UNDER, y: ROAD };
}

/** What a standing bus has beside it, kept while it stands there. */
export type Beside = { x: number; z: number; edges: Edge[] };
export const nowhere = (): Beside => ({ x: NaN, z: NaN, edges: [] });

const at = new Matrix4(), v = new Vector3();
export class BusGlow {
    private readonly windows = new Beams(windowPatch(), MOST, windowLight());
    get mesh() { return this.windows.mesh; }
    constructor() { this.mesh.name = 'bus-window-light'; this.mesh.visible = false; for (let i = 0; i < MOST; i++) this.mesh.setColorAt(i, LIGHT); }
    /** The light of a bus at `m` (−z ahead, y up from the road), `len` by `width`, that `stands` or drives. */
    bus(m: Matrix4, len: number, width: number, stands: boolean, beside: Beside) {
        const e = m.elements, x = e[12]!, z = e[14]!, each = (len - 1) / ALONG;
        const middle = (i: number) => (i - (ALONG - 1) / 2) * each;
        if (!stands) beside.x = NaN;
        else if (!(Math.hypot(beside.x - x, beside.z - z) < 0.05)) {
            beside.x = x; beside.z = z; beside.edges.length = 0;
            for (const side of [1, -1]) for (let i = 0; i < ALONG; i++) beside.edges.push(edgeOf(width / 2, (out) => {
                v.set(side * out, 0, middle(i)).applyMatrix4(m);
                const g = groundUnder(v.x, v.y, v.z);
                return g === null ? null : g - v.y;
            }));
        }
        let k = 0;
        for (const side of [1, -1]) for (let i = 0; i < ALONG; i++) {
            const g = stands ? beside.edges[k++] : undefined;
            // (the patch lies along x and reaches out along z)
            at.makeRotationY(side * Math.PI / 2).scale(v.set(each / PIECE, 1, 0.8)).setPosition(side * (g?.out ?? width / 2 - UNDER), g?.y ?? ROAD, middle(i));
            this.windows.push(at.premultiply(m));
        }
    }
    flush() { this.windows.flush(); }
    dispose() { this.windows.dispose(); }
}
