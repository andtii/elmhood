// The kommun's hiking trails and running tracks on the town map (town/trails.gen.json, made by
// tools/pipeline/src/build-trails.ts from OpenStreetMap and Naturvårdsverket). Fetched the first
// time the map shows them. Picking and the box are pure, tested (trails.test.ts).
import { toScreen, type Bounds, type MapView } from './view.ts';

export type Trail = { id: string; name: string; kind: 'led' | 'spår'; colour: string; len: number; src: 'osm' | 'nv'; lines: number[][] };
type TrailsFile = { note: string; sources: string[]; trails: Trail[] };

let loading: Promise<TrailsFile> | null = null;
/** The trails, loaded once (about 100 kB), the first time the map shows them. */
export function loadTrails(): Promise<TrailsFile> {
    loading ??= import('../../../../town/trails.gen.json').then((m) => (m.default ?? m) as unknown as TrailsFile)
        .catch((e) => { loading = null; throw e; });
    return loading;
}

/** The box round every trail, with a margin. */
export function trailsBox(trails: Trail[], margin = 300): Bounds | null {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const t of trails) for (const l of t.lines) for (let i = 0; i + 1 < l.length; i += 2) {
        minX = Math.min(minX, l[i]!); maxX = Math.max(maxX, l[i]!);
        minZ = Math.min(minZ, l[i + 1]!); maxZ = Math.max(maxZ, l[i + 1]!);
    }
    return minX <= maxX ? { minX: minX - margin, minZ: minZ - margin, maxX: maxX + margin, maxZ: maxZ + margin } : null;
}

export const union = (a: Bounds, b: Bounds | null): Bounds => (b ? {
    minX: Math.min(a.minX, b.minX), minZ: Math.min(a.minZ, b.minZ), maxX: Math.max(a.maxX, b.maxX), maxZ: Math.max(a.maxZ, b.maxZ),
} : a);

/** The point of segment a–b nearest p, and how far it is. */
function nearestOn(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number, number] {
    const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
    const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l)) : 0;
    const x = ax + t * dx, z = az + t * dz;
    return [x, z, Math.hypot(px - x, pz - z)];
}

/** The trail drawn nearest screen point (sx, sy) within `reach` px, and the point of it nearest the tap (world). */
export function pickTrail(trails: Trail[], v: MapView, sx: number, sy: number, reach: number): { trail: Trail; x: number; z: number } | null {
    const wx = v.cx + (sx - v.w / 2) / v.scale, wz = v.cz + (sy - v.h / 2) / v.scale;
    let best: { trail: Trail; x: number; z: number } | null = null, bestD = reach / v.scale;
    for (const t of trails) for (const l of t.lines) for (let i = 2; i + 1 < l.length; i += 2) {
        const [x, z, d] = nearestOn(wx, wz, l[i - 2]!, l[i - 1]!, l[i]!, l[i + 1]!);
        if (d <= bestD) { bestD = d; best = { trail: t, x, z }; }
    }
    return best;
}

/** The point of `t` nearest (x, z) for which `ok` holds (a tile is built there), or null. */
export function nearestWhere(t: Trail, x: number, z: number, ok: (x: number, z: number) => boolean): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null, bestD = Infinity;
    for (const l of t.lines) for (let i = 0; i + 1 < l.length; i += 2) {
        const px = l[i]!, pz = l[i + 1]!, d = Math.hypot(px - x, pz - z);
        if (d < bestD && ok(px, pz)) { bestD = d; best = { x: px, z: pz }; }
    }
    return best;
}

/** Every trail as a line in its marking's colour (a white edge under it), the one chosen wider; names
 *  along them once zoomed in enough, never on top of each other. */
export function drawTrails(g: CanvasRenderingContext2D, v: MapView, trails: Trail[], sel: string | null) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    const pass = (t: Trail, width: number, colour: string, dash: number[]) => {
        g.beginPath();
        for (const l of t.lines) {
            for (let i = 0; i + 1 < l.length; i += 2) {
                const [sx, sy] = toScreen(v, l[i]!, l[i + 1]!);
                if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy);
            }
        }
        g.setLineDash(dash); g.lineWidth = width; g.strokeStyle = colour; g.stroke();
    };
    const w = v.scale < 0.05 ? 2 : v.scale < 0.3 ? 3 : 4;
    for (const t of trails) {
        const on = t.id === sel;
        pass(t, (on ? w + 3 : w) + 2.5, '#ffffffd8', []);
        // a running track dashed, so it reads apart from the trails
        pass(t, on ? w + 3 : w, t.colour, t.kind === 'spår' ? [w * 2.2, w * 1.4] : []);
    }
    g.setLineDash([]);
    if (v.scale < 0.04) return;
    g.font = '700 11px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const boxes: [number, number, number, number][] = [];
    for (const t of trails) {
        const l = t.lines.reduce((a, b) => (b.length > a.length ? b : a));
        const m = Math.floor(l.length / 4) * 2;
        const [sx, sy] = toScreen(v, l[m]!, l[m + 1]!);
        if (sx < -100 || sx > v.w + 100 || sy < -20 || sy > v.h + 20) continue;
        const text = `🥾 ${t.name}`, hw = g.measureText(text).width / 2 + 3;
        const box: [number, number, number, number] = [sx - hw, sy - 18, sx + hw, sy - 4];
        if (t.id !== sel && boxes.some((b) => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
        boxes.push(box);
        g.lineWidth = 3; g.strokeStyle = '#ffffffe0'; g.strokeText(text, sx, sy - 11);
        g.fillStyle = t.id === sel ? '#C9503A' : '#2c2c34'; g.fillText(text, sx, sy - 11);
    }
}

export const fmtLen = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} km` : `${m} m`);
