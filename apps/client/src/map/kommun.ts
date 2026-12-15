// Älmhults kommun's border on the town map (town/kommun.gen.json): a dashed line, the land outside a
// little faded, and the kommun's name once along the line when zoomed out. Fetched the first time the
// map opens. Pure but for the drawing and the fetch, tested (kommun.test.ts).
import { inKommun, type Kommun } from '@elmhood/protocol';
import { toScreen, type Bounds, type MapView } from './view.ts';
import { watched } from '../version/watch.ts';

let loading: Promise<Kommun> | null = null;
/** The border, loaded once (about 11 kB, 5 kB compressed). */
export function loadKommun(): Promise<Kommun> {
    loading ??= watched(() => import('../../../../town/kommun.gen.json'))().then((m) => (m.default ?? m) as unknown as Kommun).catch((e) => { loading = null; throw e; });
    return loading;
}

/** How far past the border the map goes (m). */
const ROUND = 1200;
/** What the map can show: the region's picture, and all of the kommun with some land round it. */
export function mapBounds(region: Bounds, k: Bounds | null): Bounds {
    if (!k) return region;
    return { minX: Math.min(region.minX, k.minX - ROUND), minZ: Math.min(region.minZ, k.minZ - ROUND), maxX: Math.max(region.maxX, k.maxX + ROUND), maxZ: Math.max(region.maxZ, k.maxZ + ROUND) };
}

/** A closed ring [x, y, …] cut to the box (Sutherland–Hodgman): where it left the box it runs along the box's edge. */
export function clipRing(ring: readonly number[], b: Bounds): number[] {
    let pts: readonly number[] = ring;
    const cut = (axis: 0 | 1, at: number, above: boolean) => {
        const out: number[] = [], n = pts.length;
        for (let i = 0; i < n; i += 2) {
            const j = (i + n - 2) % n, a = pts[j + axis]!, c = pts[i + axis]!, inA = above ? a >= at : a <= at, inC = above ? c >= at : c <= at;
            if (inA !== inC) { const t = (at - a) / (c - a); out.push(pts[j]! + (pts[i]! - pts[j]!) * t, pts[j + 1]! + (pts[i + 1]! - pts[j + 1]!) * t); out[out.length - 2 + axis] = at; }
            if (inC) out.push(pts[i]!, pts[i + 1]!);
        }
        pts = out;
    };
    cut(0, b.minX, true); cut(0, b.maxX, false); cut(1, b.minZ, true); cut(1, b.maxZ, false);
    return pts as number[];
}

/** The pieces of a closed ring (screen px) that a box shows, each with how far along the ring it starts: a dash is then where it was when the map is dragged. */
export function shownPieces(ring: readonly number[], b: Bounds): { from: number; pts: number[] }[] {
    const out: { from: number; pts: number[] }[] = [], n = ring.length;
    let s = 0, open: number[] | null = null;
    for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n, ax = ring[i]!, ay = ring[i + 1]!, bx = ring[j]!, by = ring[j + 1]!, d = Math.hypot(bx - ax, by - ay);
        // the part of this edge in the box (Liang–Barsky): a long edge, zoomed in, reaches far past the screen
        let t0 = 0, t1 = 1;
        const side = (p: number, q: number) => { if (p === 0) { if (q < 0) t1 = -1; } else if (p < 0) t0 = Math.max(t0, q / p); else t1 = Math.min(t1, q / p); };
        side(ax - bx, ax - b.minX); side(bx - ax, b.maxX - ax); side(ay - by, ay - b.minZ); side(by - ay, b.maxZ - ay);
        if (t0 < t1) {
            if (!open || t0 > 0) { open = [ax + (bx - ax) * t0, ay + (by - ay) * t0]; out.push({ from: s + d * t0, pts: open }); }
            open.push(ax + (bx - ax) * t1, ay + (by - ay) * t1);
            if (t1 < 1) open = null;
        } else open = null;
        s += d;
    }
    return out;
}

/** A place for a text `width` px long along the ring (screen px): its middle on the line, its angle (never upside down). */
export type Along = { x: number; y: number; angle: number };
/**
 * The straightest stretch of the line as long as the text, whole within `b`, the upper ones first where
 * two are as straight, and not over `boxes`; null when the line is nowhere straight enough.
 */
export function straightest(ring: readonly number[], b: Bounds, width: number, boxes: readonly (readonly [number, number, number, number])[] = []): Along | null {
    const n = ring.length / 2;
    let best: Along | null = null, bestCost = width * 0.16;
    for (let i = 0; i < n; i++) {
        const ax = ring[i * 2]!, ay = ring[i * 2 + 1]!;
        if (ax < b.minX || ax > b.maxX || ay < b.minZ || ay > b.maxZ) continue;
        // as far on as the text is long
        let k = i, ex = ax, ey = ay;
        for (let m = 1; m < n; m++) {
            const q = (i + m) % n, px = ex, py = ey;
            ex = ring[q * 2]!; ey = ring[q * 2 + 1]!; k = i + m;
            const d = Math.hypot(ex - ax, ey - ay);
            if (d >= width) { const d0 = Math.hypot(px - ax, py - ay), t = (width - d0) / (d - d0 || 1); ex = px + (ex - px) * t; ey = py + (ey - py) * t; break; }
        }
        const dx = ex - ax, dy = ey - ay, d = Math.hypot(dx, dy);
        if (d < width * 0.95 || ex < b.minX || ex > b.maxX || ey < b.minZ || ey > b.maxZ) continue;
        let bend = 0;
        for (let q = i + 1; q < k; q++) { const m = q % n; bend = Math.max(bend, Math.abs((ring[m * 2]! - ax) * dy - (ring[m * 2 + 1]! - ay) * dx) / d); }
        const mx = ax + dx / 2, my = ay + dy / 2;
        // a level text reads best; higher up before lower down
        const cost = bend + (Math.abs(dy) / d) * width * 0.05 + ((my - b.minZ) / (b.maxZ - b.minZ)) * width * 0.04;
        if (cost >= bestCost) continue;
        const hw = Math.abs(dx) / 2 + 12, hh = Math.abs(dy) / 2 + 12;
        if (boxes.some((q) => q[0] < mx + hw && mx - hw < q[2] && q[1] < my + hh && my - hh < q[3])) continue;
        let angle = Math.atan2(dy, dx);
        if (angle > Math.PI / 2) angle -= Math.PI; else if (angle <= -Math.PI / 2) angle += Math.PI;
        best = { x: mx, y: my, angle }; bestCost = cost;
    }
    return best;
}

/** Farther out than this (px per metre) the kommun's name stands along the line. */
export const NAME_UNTIL = 0.1;
const LINE = '#6a4d7c', VEIL = '#eef0e88a', FONT = '700 13px Nunito, system-ui, sans-serif';
/** Past the screen's edge by this (px): what is cut there isn't seen. */
const PAST = 16;

/** Draws the border over the map's pictures: to the land outside a veil, then the line. */
export function drawBorder(g: CanvasRenderingContext2D, v: MapView, k: Kommun) {
    const box = { minX: -PAST, minZ: -PAST, maxX: v.w + PAST, maxZ: v.h + PAST };
    const rings = k.rings.map((r) => { const o = new Array<number>(r.length); for (let i = 0; i < r.length; i += 2) [o[i], o[i + 1]] = toScreen(v, r[i]!, r[i + 1]!); return o; });
    const pieces = rings.flatMap((r) => shownPieces(r, box));
    g.fillStyle = VEIL;
    if (!pieces.length) { if (!inKommun(k, v.cx, v.cz)) g.fillRect(0, 0, v.w, v.h); return; }
    g.beginPath();
    g.rect(box.minX, box.minZ, box.maxX - box.minX, box.maxZ - box.minZ);
    for (const r of rings) {
        const c = clipRing(r, box);
        for (let i = 0; i < c.length; i += 2) if (i) g.lineTo(c[i]!, c[i + 1]!); else g.moveTo(c[i]!, c[i + 1]!);
        if (c.length) g.closePath();
    }
    g.fill('evenodd');
    g.lineJoin = 'round'; g.lineCap = 'butt';
    const w = v.scale < 0.03 ? 1.8 : v.scale < 0.3 ? 2.2 : 2.8, dash = [w * 4, w * 2.6], period = dash[0]! + dash[1]!;
    for (const [width, colour, dashed] of [[w + 2.5, '#ffffffb0', false], [w, LINE, true]] as const) {
        g.lineWidth = width; g.strokeStyle = colour; g.setLineDash(dashed ? dash : []);
        for (const p of pieces) {
            g.lineDashOffset = p.from % period;
            g.beginPath();
            for (let i = 0; i < p.pts.length; i += 2) if (i) g.lineTo(p.pts[i]!, p.pts[i + 1]!); else g.moveTo(p.pts[i]!, p.pts[i + 1]!);
            g.stroke();
        }
    }
    g.setLineDash([]); g.lineDashOffset = 0;
}

/** Where the name stands: kept while the map is dragged, so it doesn't run along the line. */
let held: { scale: number; x: number; z: number; angle: number } | null = null;
/** Draws the kommun's name once along the line, clear of `boxes`; its box is added to them. */
export function drawBorderName(g: CanvasRenderingContext2D, v: MapView, k: Kommun, boxes: [number, number, number, number][]) {
    if (v.scale >= NAME_UNTIL) return;
    g.font = FONT;
    const tw = g.measureText(k.name).width + 10;
    const box = (x: number, y: number, a: number): [number, number, number, number] => { const hw = (Math.abs(Math.cos(a)) * tw) / 2 + 9, hh = (Math.abs(Math.sin(a)) * tw) / 2 + 9; return [x - hw, y - hh, x + hw, y + hh]; };
    // the map's buttons stand along the top and the bottom
    const b = { minX: 8, minZ: 56, maxX: v.w - 8, maxZ: v.h - 64 };
    let at: [number, number] | null = null;
    if (held && held.scale === v.scale) {
        at = toScreen(v, held.x, held.z);
        const q = box(at[0], at[1], held.angle);
        if (q[0] < b.minX || q[1] < b.minZ || q[2] > b.maxX || q[3] > b.maxZ) at = null;
    }
    if (!at) {
        const r = k.rings[0]!, o = new Array<number>(r.length);
        for (let i = 0; i < r.length; i += 2) [o[i], o[i + 1]] = toScreen(v, r[i]!, r[i + 1]!);
        const s = straightest(o, b, tw, boxes);
        if (!s) { held = null; return; }
        held = { scale: v.scale, x: v.cx + (s.x - v.w / 2) / v.scale, z: v.cz + (s.y - v.h / 2) / v.scale, angle: s.angle };
        at = [s.x, s.y];
    }
    boxes.push(box(at[0], at[1], held!.angle));
    g.save();
    g.translate(at[0], at[1]); g.rotate(held!.angle);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 6; g.strokeStyle = '#f4f3ecf0'; g.strokeText(k.name, 0, 0);
    g.fillStyle = LINE; g.fillText(k.name, 0, 0);
    g.restore();
}
