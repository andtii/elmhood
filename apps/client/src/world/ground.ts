// Tile ground: terrain draped with a land-use canvas (times shared tiled grass / soil detail),
// painted here, plus real geometry for everything that is not plain ground: carriageways, kerbs,
// raised pavements, paths, markings, railway track and platforms (ground/shape.ts).
// Per tile: terrain + surfaces + markings = 3 draw calls.
import { CanvasTexture, SRGBColorSpace, LinearMipmapLinearFilter } from 'three';
import { GROUND, type GenTile, type XZ } from '@elmhood/town-kit';
import { GROUND_TEXTURE } from '../config.ts';
import { DRIVE, WEAR } from './ground/roads.ts';
import { tileLevels } from './water/tileLevels.ts';

export { terrainMaterial } from './ground/materials.ts';

/** Under a lake's water, and where its bank rises: sand and gravel. */
const SHORE_PAINT = '#867a5e';

/** Land-use colours for the terrain. Roads are geometry; underneath them we only paint a
 *  slightly narrower worn verge colour so nothing green shows through at their edges. */
export function paintGround(t: GenTile): CanvasTexture {
    const S = GROUND_TEXTURE;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d')!;
    const { minX, minZ, maxX } = t.bounds;
    const k = S / (maxX - minX);
    const px = (p: XZ): [number, number] => [(p[0] - minX) * k, (p[1] - minZ) * k];

    g.fillStyle = GROUND.base;
    g.fillRect(0, 0, S, S);
    noise(g, S, t.id, 0.05);

    const path = (ring: XZ[]) => { ring.forEach((p, i) => { const [x, y] = px(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    // a water area with a lake's level has its water drawn over it (water/townMesh.ts): under it, and on the bank
    // its polygon's edge rises to between the grid's vertices, the ground is the shore's
    const levels = tileLevels(t.id);
    let wk = 0;
    for (const a of t.areas) {
        g.beginPath();
        path(a.ring);
        for (const h of a.holes ?? []) path(h);
        const lake = a.kind === 'water' && levels?.[wk++] != null;
        g.fillStyle = lake ? SHORE_PAINT : GROUND[a.kind] ?? GROUND.base;
        g.fill('evenodd');
    }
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
    for (const r of t.rails) line(r.pts, 4.5, '#77706a'); // track bed (tracks are drawn by the railway code)
    for (const r of t.roads) {
        if (r.tunnel || (r as { h?: number[] }).h) continue;
        // worn verge / shoulder beside the road (gravelly, trodden)
        if (DRIVE.has(r.kind)) line(r.pts, r.width + 1.2, '#7d7a62');
        else line(r.pts, r.width + 0.4, r.worn ? fading(r.pts, r.worn) : '#7f7c62');
    }

    const tex = new CanvasTexture(c);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 8;
    tex.minFilter = LinearMipmapLinearFilter;
    return tex;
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
