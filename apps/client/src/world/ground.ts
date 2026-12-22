// Tile ground: terrain draped with a land-use canvas (times shared tiled grass / soil detail),
// painted here, plus real geometry for everything that is not plain ground: carriageways, kerbs,
// raised pavements, paths, markings, railway track and platforms (ground/shape.ts).
// Per tile: terrain + surfaces + markings = 3 draw calls.
import { type CanvasTexture, LinearMipmapLinearFilter } from 'three';
import { canvasPicture, GROUND, type GenTile, type XZ } from '@elmhood/town-kit';
import { GROUND_TEXTURE } from '../config.ts';
import { DRIVE, WEAR } from './ground/roads.ts';
import { tileLevels } from './water/tileLevels.ts';

export { terrainMaterial } from './ground/materials.ts';

/** Under a lake's water, and where its bank rises: sand and gravel. */
const SHORE_PAINT = '#867a5e';

/** Ground nothing green grows on: beside a road in it no strip is worn. */
const BARE = new Set(['commercial', 'industrial', 'railway', 'parking', 'bus_station', 'platform', 'paved', 'sand', 'water']);

type Box = readonly [x0: number, z0: number, x1: number, z1: number];
const boxOf = (pts: readonly XZ[], r = 0): Box => pts.reduce<Box>(([a, b, c, d], [x, z]) => [Math.min(a, x - r), Math.min(b, z - r), Math.max(c, x + r), Math.max(d, z + r)], [Infinity, Infinity, -Infinity, -Infinity]);
const meet = (p: Box, q: Box) => p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];

/** Land-use colours for the terrain. Roads are geometry; underneath them we only paint a
 *  slightly narrower worn verge colour so nothing green shows through at their edges. */
export function paintGround(t: GenTile): CanvasTexture {
    const S = GROUND_TEXTURE;
    const tex = canvasPicture(S, S, (g) => paintLand(g, t), 8)!;
    tex.minFilter = LinearMipmapLinearFilter;
    return tex;
}

/** (exported for its test) */
export function paintLand(g: CanvasRenderingContext2D, t: GenTile) {
    const S = GROUND_TEXTURE;
    const { minX, minZ, maxX } = t.bounds;
    const k = S / (maxX - minX);
    const px = (p: XZ): [number, number] => [(p[0] - minX) * k, (p[1] - minZ) * k];

    g.fillStyle = GROUND.base;
    g.fillRect(0, 0, S, S);
    noise(g, S, t.id, 0.05);

    const path = (ring: XZ[]) => { ring.forEach((p, i) => { const [x, y] = px(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    /** The trodden ground along a path that wears out into the grass at an end: less and less of it there. */
    const fading = (pts: XZ[], worn: readonly [boolean, boolean]) => {
        const [a, b] = [pts[0]!, pts[pts.length - 1]!], [ax, ay] = px(a), [bx, by] = px(b), at = Math.min(0.5, WEAR / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)), f = g.createLinearGradient(ax, ay, bx, by);
        f.addColorStop(0, worn[0] ? '#7f7c6200' : '#7f7c62'); f.addColorStop(at, '#7f7c62');
        f.addColorStop(1 - at, '#7f7c62'); f.addColorStop(1, worn[1] ? '#7f7c6200' : '#7f7c62');
        return f;
    };
    const line = (pts: XZ[], width: number, colour: string | CanvasGradient) => {
        g.beginPath();
        pts.forEach((p, i) => { const [x, y] = px(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
        g.lineWidth = width * k;
        g.strokeStyle = colour;
        g.stroke();
    };
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // the worn, trodden verge beside each road
    const verges = t.roads.filter((r) => !r.tunnel && !(r as { h?: number[] }).h).map((r) => {
        const drive = DRIVE.has(r.kind), width = r.width + (drive ? 1.2 : 0.4);
        return { box: boxOf(r.pts, width / 2), draw: () => line(r.pts, width, drive ? '#7d7a62' : r.worn ? fading(r.pts, r.worn) : '#7f7c62') };
    });
    // a water area with a lake's level has its water drawn over it (water/townMesh.ts): under it, and on the bank
    // its polygon's edge rises to between the grid's vertices, the ground is the shore's
    const levels = tileLevels(t.id);
    let wk = 0;
    const areas = t.areas.map((a) => ({ a, box: boxOf(a.ring), colour: a.kind === 'water' && levels?.[wk++] != null ? SHORE_PAINT : GROUND[a.kind] ?? GROUND.base! }));
    const fill = ({ a, colour }: typeof areas[0]) => {
        g.beginPath();
        path(a.ring);
        for (const h of a.holes ?? []) path(h);
        g.fillStyle = colour;
        g.fill('evenodd');
    };
    // the verges are worn in grass alone: over the green ground, and under what is paved or gravelled and what lies on that, where the green has them again
    const over: typeof areas = [];
    for (const it of areas) if (BARE.has(it.a.kind) || over.some((o) => meet(o.box, it.box))) over.push(it); else fill(it);
    for (const v of verges) v.draw();
    for (const it of over) {
        fill(it);
        const by = BARE.has(it.a.kind) ? [] : verges.filter((v) => meet(v.box, it.box));
        if (!by.length) continue;
        g.save();
        g.clip('evenodd');
        for (const v of by) v.draw();
        g.restore();
    }
    for (const r of t.rails) line(r.pts, 4.5, '#77706a'); // track bed (tracks are drawn by the railway code)
}

function noise(g: CanvasRenderingContext2D, S: number, seed: string, alpha: number) {
    let s = 0; for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < S * 6; i++) {
        g.fillStyle = rnd() < 0.5 ? `rgba(0,0,0,${alpha})` : `rgba(255,255,255,${alpha * 0.6})`;
        const r = 2 + rnd() * 10;
        g.fillRect(rnd() * S, rnd() * S, r, r);
    }
}
