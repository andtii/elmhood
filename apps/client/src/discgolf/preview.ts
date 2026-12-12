// What a throw will do, before it is thrown (docs/design/games.md, round 3): the preview line, the
// first 60 % of the flight for the disc, style, angle and power in hand, drawn as dots on the way; and
// the disc's own line, seen from above thrown hyzer, flat and anhyzer, for its card. Both are the
// real flight (flight.ts) without the wind or the trees, so judging those stays the player's.
import { BufferAttribute, BufferGeometry, CanvasTexture, Points, PointsMaterial, type Object3D } from 'three';
import type { DiscSpec, ThrowStyle } from '@elmhood/protocol';
import { launch, release, step, type Cast } from './flight.ts';

/** How much of the flight the line shows, and every how many steps it takes a point. */
export const PREVIEW_SHARE = 0.6;
const EVERY = 3, MOST_STEPS = 60 * 8, DT = 1 / 60;

/** A cast against the ground alone: `ground(x, z)` its height (null: none known, treated as far below). */
export function groundCast(ground: (x: number, z: number) => number | null): Cast {
    return (x, y, z, dx, dy, dz, len) => {
        const x1 = x + dx * len, y1 = y + dy * len, z1 = z + dz * len;
        const g = ground(x1, z1);
        if (g == null || y1 > g) return null;
        const above = y - (ground(x, z) ?? g);
        const t = above <= 0 ? 0 : Math.min(len, (len * above) / Math.max(1e-6, above + (g - y1)));
        return { t, nx: 0, ny: 1, nz: 0 };
    };
}

/** The points (x, y, z, flat) of the first PREVIEW_SHARE of a throw's flight, up to where it first meets the ground. */
export function previewPath(spec: DiscSpec, style: ThrowStyle, x: number, y: number, z: number, yaw: number, pitch: number, power: number, tilt: number, cast: Cast): number[] {
    const v = release(style, yaw, pitch, power);
    const d = launch(spec, style, x, y, z, v.vx, v.vy, v.vz, tilt, null);
    const pts = [d.x, d.y, d.z];
    let n = 0;
    for (; n < MOST_STEPS && d.phase === 'air'; n++) {
        step(d, DT, cast, null);
        if (n % EVERY === EVERY - 1 || d.phase !== 'air') pts.push(d.x, d.y, d.z);
    }
    const keep = Math.max(2, Math.ceil((pts.length / 3) * PREVIEW_SHARE));
    return pts.slice(0, keep * 3);
}

/** The disc's line from above, thrown north at 90 % power hyzer, flat and anhyzer on flat ground: for each, [x, forward] pairs to where it lies. */
export function discLines(spec: DiscSpec, style: ThrowStyle, tilt = 0.3): number[][] {
    const flat: Cast = (x, y, z, dx, dy, dz, len) => {
        if (dy >= 0) return null;
        const t = -y / dy;
        return t >= 0 && t <= len ? { t, nx: 0, ny: 1, nz: 0 } : null;
    };
    return [tilt, 0, -tilt].map((a) => {
        const v = release(style, 0, 0.17, 0.9);
        const d = launch(spec, style, 0, 1.2, 0, v.vx, v.vy, v.vz, a, null, 0);
        const out = [0, 0];
        for (let i = 0; i < 60 * 12 && d.phase !== 'rest'; i++) {
            step(d, DT, flat, null);
            if (i % 6 === 5 || (d.phase as string) === 'rest') out.push(d.x, -d.z);
        }
        return out;
    });
}

/** A round dot, soft at the edge. */
function dotTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    if (g) {
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(16, 16, 12, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 3; g.stroke();
    }
    return new CanvasTexture(c);
}

/** The dots on the course: a few pixels each, whatever the distance, a little smaller far off. */
export class PreviewLine {
    readonly object: Object3D;
    private geo = new BufferGeometry();
    private tex = dotTexture();
    private mat = new PointsMaterial({ map: this.tex, size: 9, sizeAttenuation: false, transparent: true, opacity: 0.9, alphaTest: 0.2, depthWrite: false, fog: false });
    private pos = new Float32Array(3 * 200);

    constructor() {
        this.geo.setAttribute('position', new BufferAttribute(this.pos, 3));
        const dots = new Points(this.geo, this.mat);
        dots.frustumCulled = false;
        dots.renderOrder = 6;
        dots.visible = false;
        this.object = dots;
    }

    show(pts: number[] | null) {
        if (!pts || pts.length < 6) { this.object.visible = false; return; }
        const n = Math.min(pts.length, this.pos.length);
        this.pos.set(pts.slice(0, n));
        this.geo.setDrawRange(0, n / 3);
        (this.geo.attributes.position as BufferAttribute).needsUpdate = true;
        this.object.visible = true;
    }

    dispose() { this.geo.dispose(); this.mat.dispose(); this.tex.dispose(); }
}
