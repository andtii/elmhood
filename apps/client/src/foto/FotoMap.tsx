// The photo page's map: the town map's picture, the buildings' outlines, where you are, the place
// chosen and the jobs there are. Drawn only when something changed, to spare the battery.
import { component } from 'sigx';
import { buildingAt, directionOf, inside, type PhotoJob, type Pt } from '@elmhood/protocol';
import { clampView, panBy, toScreen, toWorld, visible, zoomAt, type Bounds, type MapView } from '../map/view.ts';
import { housesIn, loadManifest, picture, streetNames, type House, type Manifest } from './town.ts';
import { poseNow } from './phone.ts';

/** What the page tells the map. `draw` is the map's: call it after a change. */
export const fotoMap = {
    chosen: null as { x: number; z: number; ring?: Pt[] } | null,
    jobs: [] as PhotoJob[],
    /** where the photos being taken now were taken */
    trail: (): { x?: number; z?: number }[] => [],
    onTap: (_x: number, _z: number, _house: House | null) => {},
    draw: () => {},
    /** moves the middle of the map */
    centre: (_x: number, _z: number) => {},
    middle: () => ({ x: view.cx, z: view.cz }),
};
/** Outlines show from this zoom (px per metre). */
const HOUSES_FROM = 1.1;
/** A tap this close to a building (px) is on it. */
const TAP = 10;

let view: MapView = { cx: 74, cz: -60, scale: 3, w: 1, h: 1 };
let man: Manifest | null = null;
const bounds = (): Bounds => man ?? { minX: -2000, minZ: -3250, maxX: 2000, maxZ: 2500 };

export const FotoMap = component((ctx) => {
    let canvas: HTMLCanvasElement | null = null, raf = 0;

    const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; paint(); }); };
    fotoMap.draw = draw;
    fotoMap.centre = (x, z) => { view = clampView({ ...view, cx: x, cz: z, scale: Math.max(view.scale, 3) }, bounds()); draw(); };
    void loadManifest().then((m) => { man = m; draw(); });
    window.addEventListener('resize', draw);
    ctx.onUnmounted(() => { window.removeEventListener('resize', draw); cancelAnimationFrame(raf); fotoMap.draw = () => {}; });

    const shown = (): House[] => {
        if (view.scale < HOUSES_FROM) return [];
        const v = visible(view);
        return housesIn(v.minX, v.minZ, v.maxX, v.maxZ);
    };

    function paint() {
        const c = canvas;
        if (!c) return;
        const w = c.clientWidth, h = c.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
        if (!w || !h) return;
        if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
        view = clampView({ ...view, w, h }, bounds());
        const g = c.getContext('2d')!;
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.fillStyle = '#e4e8d2';
        g.fillRect(0, 0, w, h);
        if (man) {
            const [ox, oy] = toScreen(view, man.minX, man.minZ), o = man.overview, all = picture(o.file);
            if (all) g.drawImage(all, ox, oy, o.w * o.mpp * view.scale, o.h * o.mpp * view.scale);
            const v = visible(view), s = man.chunk.size;
            if (view.scale >= 0.5) {
                for (let row = Math.max(0, Math.floor((v.minZ - man.minZ) / s)); row <= Math.min(man.chunk.rows - 1, Math.floor((v.maxZ - man.minZ) / s)); row++)
                    for (let col = Math.max(0, Math.floor((v.minX - man.minX) / s)); col <= Math.min(man.chunk.cols - 1, Math.floor((v.maxX - man.minX) / s)); col++) {
                        const img = picture(man.chunk.files[row * man.chunk.cols + col]!);
                        if (!img) continue;
                        const [sx, sy] = toScreen(view, man.minX + col * s, man.minZ + row * s), k = man.chunk.mpp * view.scale;
                        g.drawImage(img, sx, sy, img.naturalWidth * k + 0.5, img.naturalHeight * k + 0.5);
                    }
            }
        }
        const trace = (ring: Pt[]) => {
            g.beginPath();
            ring.forEach((p, i) => { const [sx, sy] = toScreen(view, p[0], p[1]); if (i) g.lineTo(sx, sy); else g.moveTo(sx, sy); });
            g.closePath();
        };
        g.lineWidth = 1; g.strokeStyle = '#6b4a2a88';
        for (const b of shown()) { trace(b.footprint); g.stroke(); }

        // street names, the long streets first
        g.font = 'italic 500 12px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const taken: [number, number][] = [];
        if (view.scale >= 0.8) for (const s of streetNames()) {
            const [sx, sy] = toScreen(view, s.x, s.z);
            if (sx < 0 || sy < 0 || sx > w || sy > h || taken.some(([x, y]) => Math.abs(x - sx) < 110 && Math.abs(y - sy) < 18)) continue;
            taken.push([sx, sy]);
            g.lineWidth = 3; g.strokeStyle = '#ffffffd0'; g.strokeText(s.s, sx, sy);
            g.fillStyle = '#4d4d55'; g.fillText(s.s, sx, sy);
        }

        for (const j of fotoMap.jobs) {
            const [sx, sy] = toScreen(view, j.x, j.z);
            if (sx < -20 || sy < -20 || sx > w + 20 || sy > h + 20) continue;
            g.beginPath(); g.arc(sx, sy, 10, 0, Math.PI * 2);
            g.fillStyle = j.state === 'done' ? '#2f9a50' : '#C9503A'; g.fill();
            g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
            g.font = '700 11px Nunito, system-ui, sans-serif'; g.fillStyle = '#fff'; g.fillText(String(j.id), sx, sy + 0.5);
        }

        for (const p of fotoMap.trail()) {
            if (p.x === undefined || p.z === undefined) continue;
            const [sx, sy] = toScreen(view, p.x, p.z);
            g.beginPath(); g.arc(sx, sy, 5, 0, Math.PI * 2); g.fillStyle = '#F2C14E'; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#2E3A5C'; g.stroke();
        }

        const sel = fotoMap.chosen;
        if (sel?.ring) { trace(sel.ring); g.fillStyle = '#F2C14E66'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#C9503A'; g.stroke(); }
        else if (sel) {
            const [sx, sy] = toScreen(view, sel.x, sel.z);
            g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy - 16, 7, Math.PI * 0.75, Math.PI * 2.25); g.closePath();
            g.fillStyle = '#C9503A'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
        }

        const me = poseNow();
        if (me.x !== undefined && me.z !== undefined) {
            const [sx, sy] = toScreen(view, me.x, me.z);
            g.beginPath(); g.arc(sx, sy, Math.max(12, (me.acc ?? 0) * view.scale), 0, Math.PI * 2); g.fillStyle = '#4aa3ff30'; g.fill();
            if (me.bearing !== undefined) {
                const [dx, dz] = directionOf(me.bearing), a = Math.atan2(dz, dx);
                g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy, 34, a - 0.5, a + 0.5); g.closePath(); g.fillStyle = '#1F6FEB66'; g.fill();
            }
            g.beginPath(); g.arc(sx, sy, 7, 0, Math.PI * 2); g.fillStyle = '#1F6FEB'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
        }
    }

    // ------------------------------------------------------------ fingers: drag, pinch, tap; a mouse's wheel
    const pts = new Map<number, { x: number; y: number }>();
    let downAt = 0, moved = 0;
    const local = (e: MouseEvent) => { const r = canvas!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const onDown = (e: PointerEvent) => {
        canvas!.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, local(e));
        if (pts.size === 1) { downAt = performance.now(); moved = 0; } else moved = 99;
        e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
        const was = pts.get(e.pointerId);
        if (!was) return;
        const p = local(e), other = [...pts].find(([id]) => id !== e.pointerId)?.[1];
        if (other) {
            const d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(p.x - other.x, p.y - other.y);
            if (d0 > 0) view = zoomAt(view, d1 / d0, (p.x + other.x) / 2, (p.y + other.y) / 2, bounds());
            view = panBy(view, (p.x - was.x) / 2, (p.y - was.y) / 2, bounds());
        } else {
            view = panBy(view, p.x - was.x, p.y - was.y, bounds());
            moved += Math.hypot(p.x - was.x, p.y - was.y);
        }
        pts.set(e.pointerId, p);
        draw();
    };
    const onUp = (e: PointerEvent) => {
        const p = pts.get(e.pointerId);
        pts.delete(e.pointerId);
        if (!p || pts.size || moved >= 8 || performance.now() - downAt > 700) return;
        const [x, z] = toWorld(view, p.x, p.y);
        let hit: House | null = null;
        for (const h of shown()) if (inside(h.footprint, x, z)) hit = h;
        hit ??= buildingAt(shown(), x, z, undefined, TAP / view.scale);
        fotoMap.onTap(x, z, hit);
    };
    const attach = (el: HTMLCanvasElement | null) => {
        if (el === canvas) return;
        canvas = el;
        if (!el) return;
        el.addEventListener('pointerdown', onDown);
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); });
        el.addEventListener('wheel', (e) => { e.preventDefault(); const p = local(e); view = zoomAt(view, Math.exp(-e.deltaY * 0.0015), p.x, p.y, bounds()); draw(); }, { passive: false });
        draw();
    };
    return () => <canvas class="foto-map" ref={attach} />;
});
