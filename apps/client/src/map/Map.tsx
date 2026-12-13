// The town map (M, the map button, gamepad Back): a flat, north-up map of the whole town with
// every player on it, and a jump to any spot or to any player.
//
// The picture is drawn at build time from the gen files (tools/scripts/mapimage.ts): a small
// overview of the whole town, and 500 m chunks at 1 m per pixel loaded only when zoomed in.
// Labels (streets, places) come from town/addresses.gen.json and town/places.gen.json and are drawn here, crisp at any
// zoom. Players come from the roster (store.ts), which the server sends about once a second
// only while the map is open; players near us move with the snapshots instead.
import { component } from 'sigx';
import { isOpen, type TownPlace } from '@elmhood/protocol';
import { loadPlaces, placeTime } from '../places/store.ts';
import { me, teleport, jumpWait } from '../state.ts';
import { clientId, remotes, sendMessage } from '../net/net.ts';
import { busy, play, playing } from '../games/state.ts';
import { BOARDS, waitingAt } from '../games/boards.ts';
import { COURSE_SPOTS } from '../minigolf/places.ts';
import { boardMax } from '@elmhood/protocol';
import { decodeLook } from '../kuller/lookCode.ts';
import { TOUCH } from '../device.ts';
import { mapState, mapToggle, roster, clearRoster } from './store.ts';
import { hallUi, isMine } from '../hall/notes.ts';
import { clampView, facing, panBy, pick, toScreen, toWorld, visible, zoomAt, type Bounds, type MapView } from './view.ts';
import './map.css';
import region from '../../../../town/region.json';
import { areaKey, nearTown, type TownBox } from '../world/stream/towns.ts';
import { townsToGo } from './towns.ts';

type Manifest = Bounds & {
    overview: { file: string; mpp: number; w: number; h: number };
    chunk: { size: number; mpp: number; cols: number; rows: number; files: string[] };
};
type Label = { text: string; x: number; z: number; angle: number; tier: number; font: string; colour: string; minScale: number; place?: TownPlace };
type Sel = { kind: 'spot'; x: number; z: number } | { kind: 'town'; name: string; x: number; z: number } | { kind: 'player'; id: number; name: string } | { kind: 'board'; id: string; name: string; x: number; z: number } | { kind: 'course'; id: string; name: string; x: number; z: number; yaw: number };
type Dot = { id: number; name: string; x: number; z: number; colour: string; sx: number; sy: number };

const BASE = `${import.meta.env.BASE_URL}map/`;
/** Below this zoom (px per metre) the overview is enough; above it the 1 m chunks load. */
const CHUNKS_FROM = 0.3;
/** Chunk images kept decoded at most (each 500 × 500 px, 1 MB): enough to cover a big screen. */
const KEEP_CHUNKS = 30;
/** The zoom a map opens at, and the closest a tap on a person in the list zooms out to. */
const OPEN_SCALE = TOUCH ? 0.6 : 0.8;

// A town of the region has a map of its own (map/areas/<key>/, made like Älmhult's): the map shows
// the one of the town the player is at (world/stream/towns.ts), so a player in Älmhult never fetches
// another town's map. Its labels come from the town's addresses.gen.json.
const townAddresses = import.meta.glob<{ default: unknown }>('../../../../town/areas/*/addresses.gen.json');
const addressesOf = (key: string) => townAddresses[`../../../../town/areas/${key}/addresses.gen.json`];
const towns = region.towns as TownBox[];
const regionTowns = region.towns as (TownBox & { x: number; z: number })[];
/** whose map: '' Älmhult's, else a town's key */
let mapKey = '';
const baseOf = (key: string) => (key ? `${BASE}areas/${key}/` : BASE);
/** The map the player at (x, z) sees. */
const mapAt = (x: number, z: number) => (mapKey = nearTown(towns, (k) => addressesOf(k) !== undefined, x, z, mapKey));

const manifests = new Map<string, Promise<Manifest>>();
const loadManifest = (key: string) => {
    let p = manifests.get(key);
    if (!p) {
        p = fetch(`${baseOf(key)}manifest.json`).then((r) => {
            if (!r.ok) throw new Error(`map manifest: HTTP ${r.status}`);
            return r.json() as Promise<Manifest>;
        }).catch((e) => { manifests.delete(key); throw e; });
        manifests.set(key, p);
    }
    return p;
};

const labelsOf = new Map<string, Promise<Label[]>>();
const SETTLEMENT = new Set(['town', 'locality', 'neighbourhood', 'hamlet', 'suburb', 'village', 'quarter']);
const LANDMARK = new Set(['train_station', 'church', 'chapel', 'supermarket', 'school', 'college', 'civic']);
function loadLabels(key: string): Promise<Label[]> {
    const had = labelsOf.get(key);
    if (had) return had;
    const source = key ? addressesOf(key)!() : import('../../../../town/addresses.gen.json');
    const labelsP = Promise.all([source, key ? Promise.resolve([] as TownPlace[]) : loadPlaces()]).then(([m, towns]) => {
        const d = (m.default ?? m) as unknown as {
            streets: { s: string; x: number; z: number; yaw: number; len: number }[];
            places: { n: string; kind: string; x: number; z: number }[];
        };
        const out: Label[] = [];
        // shops, cafés …: from close up, with a dot that says whether they are open
        const mapped = new Set(d.places.map((p) => p.n));
        for (const p of towns) {
            if (mapped.has(p.name)) continue;                       // a landmark below
            const main = p.kind === 'grocery' || p.kind === 'library';
            out.push({ text: p.name, x: p.x, z: p.z, angle: 0, tier: main ? 3 : 4, font: '600 11px Nunito, system-ui, sans-serif', colour: '#6b4a2a', minScale: main ? 0.9 : p.kind === 'office' || p.kind === 'service' ? 3 : 1.8, place: p });
        }
        for (const p of d.places) {
            if (p.kind === 'municipality') continue;
            const big = SETTLEMENT.has(p.kind) || p.kind === 'train_station' || p.n === 'IKEA Älmhult';
            const mid = LANDMARK.has(p.kind);
            out.push({
                text: p.n, x: p.x, z: p.z, angle: 0, tier: big ? 0 : mid ? 1 : 3,
                font: big ? '700 13px Nunito, system-ui, sans-serif' : '600 11px Nunito, system-ui, sans-serif',
                colour: big ? '#2c2c34' : '#6b4a2a', minScale: big ? 0 : mid ? 0.5 : 1.3,
                place: towns.find((q) => q.name === p.n),
            });
        }
        for (const s of d.streets) {
            // along the street, never upside down
            let a = Math.atan2(-Math.cos(s.yaw), -Math.sin(s.yaw));
            if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI;
            out.push({ text: s.s, x: s.x, z: s.z, angle: a, tier: 2, font: 'italic 500 11px Nunito, system-ui, sans-serif', colour: '#4d4d55', minScale: s.len >= 300 ? 0.45 : s.len >= 120 ? 0.9 : 1.6 });
        }
        // the important first: they win where labels would overlap
        return out.toSorted((p, q) => p.tier - q.tier || q.minScale - p.minScale);
    });
    labelsOf.set(key, labelsP);
    return labelsP;
}

const overviews = new Map<string, HTMLImageElement>();
/** The overview picture of `key`'s map (one small file), loading from the first ask. */
function overviewOf(m: Manifest, key: string): HTMLImageElement {
    let img = overviews.get(key);
    if (!img) { img = new Image(); img.src = baseOf(key) + m.overview.file; overviews.set(key, img); }
    return img;
}

/** Fetch the manifest, the overview and the labels quietly a while after joining, so the first
 *  open of the map draws the town at once (about 200 kB). */
function prefetch() {
    const key = mapAt(me.position.x, me.position.z);
    loadManifest(key).then((m) => overviewOf(m, key)).catch(() => {});
    loadLabels(key).catch(() => {});
}

const JACKET = new Map<string, string>();
/** A player's dot colour: their jacket (the figure code), cached per code. */
function colourOf(look: string): string {
    let c = JACKET.get(look);
    if (!c) { c = decodeLook(look)?.jacket ?? '#C9503A'; JACKET.set(look, c); }
    return c;
}

/** What the browser check reads (probe.ts): the players drawn in the last frame, in CSS px of the canvas. */
export const mapProbe = { dots: [] as Dot[], canvas: null as HTMLCanvasElement | null, boards: [] as { id: string; sx: number; sy: number }[], courses: [] as { id: string; sx: number; sy: number }[] };

const dist = (x: number, z: number) => Math.hypot(x - me.position.x, z - me.position.z);
const fmtDist = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

/** Everyone to draw but us: the roster, with players near us where the snapshots have them. */
const others = (): Dot[] => {
    if (playing() || mapState.hidden) return [];
    const mine = clientId(), out: Dot[] = [];
    for (const p of roster.players) {
        if (p.id === mine) continue;
        let x = p.x, z = p.z;
        const r = remotes.get(p.id);
        if (r?.samples.length) { const e = r.samples[r.samples.length - 1].e; x = e.x; z = e.z; }
        out.push({ id: p.id, name: p.name, x, z, colour: colourOf(p.look), sx: 0, sy: 0 });
    }
    return out;
};

export const TownMap = component((ctx) => {
    const ui = ctx.signal({ sel: null as Sel | null, people: false, towns: false, failed: '', title: 'Älmhult' });
    let canvas: HTMLCanvasElement | null = null;
    let man: Manifest | null = null, manKey = '';
    let labels: Label[] = [];
    const chunks = new Map<number, HTMLImageElement>();
    let view: MapView = { cx: me.position.x, cz: me.position.z, scale: OPEN_SCALE, w: 1, h: 1 };
    let raf = 0;

    const bounds = (): Bounds => man ?? { minX: -2000, minZ: -3250, maxX: 2000, maxZ: 2500 };

    const open = () => {
        if (mapState.open) return;
        document.exitPointerLock?.();
        mapState.open = true; mapState.note = ''; ui.failed = '';
        ui.sel = null; ui.people = false; ui.towns = false;
        view = { ...view, cx: me.position.x, cz: me.position.z, scale: Math.max(view.scale, OPEN_SCALE) };
        sendMessage({ type: 'map', open: true });
        const key = mapAt(me.position.x, me.position.z);
        ui.title = key ? towns.find((t) => areaKey(t.name) === key)?.name ?? key : 'Älmhult';
        if (key !== manKey) { // another town's map: its own pictures and labels
            man = null; labels = [];
            for (const img of chunks.values()) img.src = '';
            chunks.clear();
        }
        loadManifest(key).then((m) => {
            if (mapKey !== key) return;
            man = m; manKey = key;
        }).catch((e) => { ui.failed = (e as Error).message; });
        loadLabels(key).then((l) => { if (mapKey === key) labels = l; });
        raf = requestAnimationFrame(frame);
    };
    const close = () => {
        if (!mapState.open) return;
        mapState.open = false;
        ui.sel = null;
        sendMessage({ type: 'map', open: false });
        clearRoster();
        cancelAnimationFrame(raf);
        mapProbe.dots = [];
    };
    const toggle = (o?: boolean) => ((o ?? !mapState.open) ? open() : close());
    mapToggle.fn = toggle;
    const early = window.setTimeout(prefetch, 8000);

    const onKey = (e: KeyboardEvent) => {
        const el = e.target as HTMLElement | null;
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
        // in a hall M moves your own note (hall/HallHud.tsx): the map leaves it alone then
        const hallM = hallUi.moving || hallUi.writing || (hallUi.reading && isMine(hallUi.reading));
        if (e.code === 'KeyM' && !e.repeat && (mapState.open || !hallM)) { e.preventDefault(); toggle(); }
        else if (e.code === 'Escape' && mapState.open) { e.preventDefault(); close(); }
        else if (mapState.open && (e.key === '+' || e.key === '=')) zoomBy(1.5);
        else if (mapState.open && (e.key === '-' || e.key === '_')) zoomBy(1 / 1.5);
    };
    window.addEventListener('keydown', onKey);
    ctx.onUnmounted(() => { clearTimeout(early); window.removeEventListener('keydown', onKey); cancelAnimationFrame(raf); if (mapToggle.fn === toggle) mapToggle.fn = null; });

    const zoomBy = (k: number) => { view = zoomAt(view, k, view.w / 2, view.h / 2, bounds()); };

    // ------------------------------------------------------------ input: drag, pinch, wheel, tap
    const pts = new Map<number, { x: number; y: number }>();
    let downAt = 0, moved = 0, pinch = 0;
    const local = (e: PointerEvent | WheelEvent) => {
        const r = canvas!.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
        canvas!.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, local(e));
        if (pts.size === 1) { downAt = performance.now(); moved = 0; }
        if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); moved = 99; }
        e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
        const prev = pts.get(e.pointerId);
        if (!prev) return;
        const p = local(e);
        if (pts.size === 1) {
            view = panBy(view, p.x - prev.x, p.y - prev.y, bounds());
            moved += Math.hypot(p.x - prev.x, p.y - prev.y);
        } else if (pts.size === 2) {
            const other = [...pts].find(([id]) => id !== e.pointerId)![1];
            const d = Math.hypot(p.x - other.x, p.y - other.y);
            const mx = (p.x + other.x) / 2, my = (p.y + other.y) / 2, pmx = (prev.x + other.x) / 2, pmy = (prev.y + other.y) / 2;
            if (pinch > 0 && d > 0) view = zoomAt(view, d / pinch, mx, my, bounds());
            view = panBy(view, mx - pmx, my - pmy, bounds());
            pinch = d;
        }
        pts.set(e.pointerId, p);
    };
    const onUp = (e: PointerEvent) => {
        const p = pts.get(e.pointerId);
        pts.delete(e.pointerId);
        if (pts.size < 2) pinch = 0;
        if (p && pts.size === 0 && moved < 8 && performance.now() - downAt < 700) tap(p.x, p.y);
    };
    const onWheel = (e: WheelEvent) => {
        e.preventDefault();
        const p = local(e);
        view = zoomAt(view, Math.exp(-e.deltaY * (e.deltaMode === 1 ? 0.05 : 0.0015)), p.x, p.y, bounds());
    };
    const tap = (sx: number, sy: number) => {
        mapState.note = '';
        const reach = TOUCH ? 22 : 14;
        const bm = mapProbe.boards.find((q) => Math.hypot(q.sx - sx, q.sy - sy) <= reach);
        const board = bm && BOARDS.find((q) => q.id === bm.id);
        if (board) { ui.sel = { kind: 'board', id: board.id, name: board.name, x: board.x, z: board.z }; return; }
        const cm = mapProbe.courses.find((q) => Math.hypot(q.sx - sx, q.sy - sy) <= reach);
        const course = cm && COURSE_SPOTS.find((q) => q.id === cm.id);
        if (course) { ui.sel = { kind: 'course', ...course }; return; }
        const id = pick(mapProbe.dots, sx, sy, reach);
        const d = mapProbe.dots.find((q) => q.id === id);
        if (d) { ui.sel = { kind: 'player', id: d.id, name: d.name }; return; }
        const [x, z] = toWorld(view, sx, sy);
        const b = bounds();
        ui.sel = x >= b.minX && x < b.maxX && z >= b.minZ && z < b.maxZ ? { kind: 'spot', x, z } : null;
    };
    const attach = (el: HTMLCanvasElement | null) => {
        if (el === canvas) return;
        canvas = el; mapProbe.canvas = el;
        if (!el) return;
        el.addEventListener('pointerdown', onDown);
        el.addEventListener('pointermove', onMove);
        el.addEventListener('pointerup', onUp);
        el.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = 0; });
        el.addEventListener('wheel', onWheel, { passive: false });
    };

    // ------------------------------------------------------------ drawing
    const chunkImage = (i: number): HTMLImageElement | null => {
        let img = chunks.get(i);
        if (img) { chunks.delete(i); chunks.set(i, img); return img.complete && img.naturalWidth ? img : null; }
        img = new Image();
        img.src = baseOf(manKey) + man!.chunk.files[i];
        chunks.set(i, img);
        while (chunks.size > KEEP_CHUNKS) {
            const [k, old] = chunks.entries().next().value!;
            old.src = ''; chunks.delete(k);
        }
        return null;
    };

    function frame() {
        raf = requestAnimationFrame(frame);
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
        g.imageSmoothingEnabled = true;
        if (man) {
            const [ox, oy] = toScreen(view, man.minX, man.minZ);
            const overview = overviewOf(man, manKey);
            if (overview.complete && overview.naturalWidth)
                g.drawImage(overview, ox, oy, man.overview.w * man.overview.mpp * view.scale, man.overview.h * man.overview.mpp * view.scale);
            if (view.scale >= CHUNKS_FROM) {
                const v = visible(view), s = man.chunk.size;
                const c0 = Math.max(0, Math.floor((v.minX - man.minX) / s)), c1 = Math.min(man.chunk.cols - 1, Math.floor((v.maxX - man.minX) / s));
                const r0 = Math.max(0, Math.floor((v.minZ - man.minZ) / s)), r1 = Math.min(man.chunk.rows - 1, Math.floor((v.maxZ - man.minZ) / s));
                for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) {
                    const img = chunkImage(row * man.chunk.cols + col);
                    if (!img) continue;
                    const [sx, sy] = toScreen(view, man.minX + col * s, man.minZ + row * s);
                    const k = man.chunk.mpp * view.scale;
                    // a hair larger, so no seams show between chunks
                    g.drawImage(img, sx, sy, img.naturalWidth * k + 0.5, img.naturalHeight * k + 0.5);
                }
            }
        }
        drawLabels(g, w, h);
        drawBoards(g);
        drawCourses(g);
        drawPlayers(g, w);
    }

    function drawLabels(g: CanvasRenderingContext2D, w: number, h: number) {
        const boxes: [number, number, number, number][] = [], time = placeTime();
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
        for (const l of labels) {
            if (view.scale < l.minScale) continue;
            const [sx, sy] = toScreen(view, l.x, l.z);
            if (sx < -150 || sx > w + 150 || sy < -20 || sy > h + 20) continue;
            g.font = l.font;
            const tw = g.measureText(l.text).width, hw = (Math.abs(Math.cos(l.angle)) * tw + Math.abs(Math.sin(l.angle)) * 12) / 2 + 3;
            const hh = (Math.abs(Math.sin(l.angle)) * tw + Math.abs(Math.cos(l.angle)) * 12) / 2 + 2;
            const box: [number, number, number, number] = [sx - hw, sy - hh, sx + hw, sy + hh];
            if (boxes.some((b) => b[0] < box[2] && box[0] < b[2] && b[1] < box[3] && box[1] < b[3])) continue;
            boxes.push(box);
            g.save();
            g.translate(sx, sy); g.rotate(l.angle);
            g.lineWidth = 3; g.strokeStyle = '#ffffffd0'; g.strokeText(l.text, 0, 0);
            g.fillStyle = l.colour; g.fillText(l.text, 0, 0);
            if (l.place) {
                g.beginPath(); g.arc(-tw / 2 - 6, 0, 3, 0, Math.PI * 2);
                g.fillStyle = isOpen(l.place, time) ? '#2f9a50' : '#b5aca4'; g.fill();
            }
            g.restore();
        }
    }

    /** The boards where games start (games/boards.ts): a marker, the game's name, who waits. */
    function drawBoards(g: CanvasRenderingContext2D) {
        const sel = ui.sel, out: { id: string; sx: number; sy: number }[] = [];
        g.font = '700 12px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        for (const b of BOARDS) {
            if (b.kind === 'minigolf') continue;   // its course's ⛳ at the door stands for it (drawCourses)
            const [sx, sy] = toScreen(view, b.x, b.z);
            out.push({ id: b.id, sx, sy });
            const on = sel?.kind === 'board' && sel.id === b.id;
            const r = on ? 11 : 9;
            g.beginPath(); g.roundRect(sx - r, sy - r, r * 2, r * 2, 4);
            g.fillStyle = '#F2C14E'; g.fill(); g.lineWidth = 2; g.strokeStyle = on ? '#C9503A' : '#2E3A5C'; g.stroke();
            g.fillStyle = '#2E3A5C'; g.textAlign = 'center'; g.fillText(b.kind === 'kurragomma' ? '🙈' : '🥏', sx, sy + 1); g.textAlign = 'left';
            // the name above the marker: players standing at the board have theirs to the right
            const w = waitingAt(b, play.games), text = w ? `${b.name} · ${w.players.length} of ${boardMax(b.kind)} waiting` : b.name;
            g.textAlign = 'center';
            g.lineWidth = 3; g.strokeStyle = '#ffffffe0'; g.strokeText(text, sx, sy - r - 9);
            g.fillStyle = '#1f2433'; g.fillText(text, sx, sy - r - 9);
            g.textAlign = 'left';
        }
        mapProbe.boards = out;
    }

    /** The bangolf courses (minigolf/places.ts): a marker at the door and the course's name. */
    function drawCourses(g: CanvasRenderingContext2D) {
        const sel = ui.sel, out: { id: string; sx: number; sy: number }[] = [];
        g.font = '700 12px Nunito, system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
        for (const c of COURSE_SPOTS) {
            const [sx, sy] = toScreen(view, c.x, c.z);
            out.push({ id: c.id, sx, sy });
            const on = sel?.kind === 'course' && sel.id === c.id, r = on ? 11 : 9;
            g.beginPath(); g.roundRect(sx - r, sy - r, r * 2, r * 2, 4);
            g.fillStyle = '#ff8fc4'; g.fill(); g.lineWidth = 2; g.strokeStyle = on ? '#C9503A' : '#2E3A5C'; g.stroke();
            g.fillStyle = '#2E3A5C'; g.fillText('⛳', sx, sy + 1);
            g.lineWidth = 3; g.strokeStyle = '#ffffffe0'; g.strokeText(c.name, sx, sy - r - 9);
            g.fillStyle = '#1f2433'; g.fillText(c.name, sx, sy - r - 9);
        }
        g.textAlign = 'left';
        mapProbe.courses = out;
    }

    function drawPlayers(g: CanvasRenderingContext2D, w: number) {
        const dots = others();
        const sel = ui.sel;
        const names = w >= 600 || dots.length <= 3;
        g.font = '700 12px Nunito, system-ui, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle';
        for (const d of dots) {
            [d.sx, d.sy] = toScreen(view, d.x, d.z);
            const on = sel?.kind === 'player' && sel.id === d.id;
            g.beginPath(); g.arc(d.sx, d.sy, on ? 8 : 6, 0, Math.PI * 2);
            g.fillStyle = d.colour; g.fill();
            g.lineWidth = 2; g.strokeStyle = on ? '#F2C14E' : '#fff'; g.stroke();
            if (names || on) {
                g.lineWidth = 3; g.strokeStyle = '#ffffffe0'; g.strokeText(d.name, d.sx + 10, d.sy);
                g.fillStyle = '#1f2433'; g.fillText(d.name, d.sx + 10, d.sy);
            }
        }
        mapProbe.dots = dots;
        if (sel?.kind === 'spot') { // a pin where the jump goes
            const [sx, sy] = toScreen(view, sel.x, sel.z);
            g.beginPath(); g.moveTo(sx, sy); g.arc(sx, sy - 16, 7, Math.PI * 0.75, Math.PI * 2.25); g.closePath();
            g.fillStyle = '#C9503A'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#fff'; g.stroke();
        }
        // us: an arrow the way we face
        const [mx, my] = toScreen(view, me.position.x, me.position.z), [fx, fy] = facing(me.yaw);
        g.beginPath();
        g.moveTo(mx + fx * 12, my + fy * 12);
        g.lineTo(mx - fx * 7 - fy * 8, my - fy * 7 + fx * 8);
        g.lineTo(mx - fx * 3, my - fy * 3);
        g.lineTo(mx - fx * 7 + fy * 8, my - fy * 7 - fx * 8);
        g.closePath();
        g.fillStyle = '#1F6FEB'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#fff'; g.stroke();
    }

    // ------------------------------------------------------------ jumping
    const go = () => {
        const sel = ui.sel;
        if (!sel) return;
        if (busy()) { mapState.note = playing() ? 'No jumping during kurragömma' : 'No jumping during the game'; return; }
        if (jumpWait() > 0) { mapState.note = 'One jump a second: try again in a moment'; return; }
        if (sel.kind === 'spot') teleport(sel.x, sel.z, me.yaw, 'spot');
        else if (sel.kind === 'town') teleport(sel.x, sel.z, 0, 'spot');
        else if (sel.kind === 'board') teleport(sel.x, sel.z, 0, 'beside');
        else if (sel.kind === 'course') teleport(sel.x, sel.z, sel.yaw, 'spot');
        else {
            const d = others().find((q) => q.id === sel.id);
            if (!d) { mapState.note = `${sel.name} has left`; ui.sel = null; return; }
            teleport(d.x, d.z, 0, 'beside');
        }
        close();
    };
    const centreOn = (x: number, z: number) => { view = clampView({ ...view, cx: x, cz: z, scale: Math.max(view.scale, OPEN_SCALE) }, bounds()); };

    return () => {
        if (!mapState.open) return null;
        void mapState.version;
        const inRound = playing() || mapState.hidden;
        const sel = ui.sel;
        const people = inRound ? [] : others().toSorted((a, b) => dist(a.x, a.z) - dist(b.x, b.z));
        const selP = sel?.kind === 'player' ? people.find((q) => q.id === sel.id) : undefined;
        const selDist = sel?.kind === 'spot' || sel?.kind === 'board' || sel?.kind === 'course' || sel?.kind === 'town' ? dist(sel.x, sel.z) : selP ? dist(selP.x, selP.z) : 0;
        const places = townsToGo(regionTowns, (k) => addressesOf(k) !== undefined, me.position.x, me.position.z);
        return (
            <div class="map">
                <canvas class="map-canvas" ref={attach} />
                <div class="map-top">
                    <b class="map-title">{ui.title}</b>
                    {!inRound && places.length > 1 && <button class="map-btn map-towns-btn" title="Orter" onClick={() => { ui.towns = !ui.towns; ui.people = false; }}>🏘</button>}
                    {!inRound && <button class="map-btn map-people-btn" onClick={() => { ui.people = !ui.people; ui.towns = false; }}>👥 {people.length}</button>}
                    <button class="map-btn map-close" title="Close (M or Esc)" onClick={() => close()}>✕</button>
                </div>
                {ui.people && !inRound && (
                    <ul class="map-people">
                        {people.map((p) => (
                            <li><button class="map-person" data-id={p.id} onClick={() => { centreOn(p.x, p.z); ui.sel = { kind: 'player', id: p.id, name: p.name }; ui.people = false; }}>
                                <i style={{ background: p.colour }} />{p.name}<small>{fmtDist(dist(p.x, p.z))}</small>
                            </button></li>
                        ))}
                        {!people.length && <li class="map-none">{roster.at ? 'Nobody else is in town' : 'Looking for players…'}</li>}
                    </ul>
                )}
                {ui.towns && !inRound && (
                    <ul class="map-people map-towns">
                        {places.map((p) => (
                            <li><button class="map-person" data-town={p.name} onClick={() => { ui.sel = { kind: 'town', name: p.name, x: p.x, z: p.z }; ui.towns = false; }}>
                                {p.name}<small>{fmtDist(dist(p.x, p.z))}</small>
                            </button></li>
                        ))}
                    </ul>
                )}
                <div class="map-zoom">
                    <button class="map-btn" title="Zoom in (+)" onClick={() => zoomBy(1.6)}>+</button>
                    <button class="map-btn" title="Zoom out (−)" onClick={() => zoomBy(1 / 1.6)}>−</button>
                    <button class="map-btn" title="Where am I" onClick={() => centreOn(me.position.x, me.position.z)}>◎</button>
                </div>
                {inRound && <div class="map-banner">Kurragömma is on: the other players are hidden and jumping is off until the round ends.</div>}
                {ui.failed && <div class="map-banner">The map picture did not load ({ui.failed})</div>}
                {sel && (
                    <div class="map-sel">
                        <span>{sel.kind === 'spot' ? 'This spot' : sel.name} · {fmtDist(selDist)}</span>
                        {!inRound && <button class="map-go" onClick={go}>{sel.kind === 'player' ? `Go to ${sel.name}` : sel.kind === 'town' ? `Gå till ${sel.name}` : sel.kind === 'board' ? 'Go to the game' : sel.kind === 'course' ? 'Go to the game' : 'Teleport here'}</button>}
                        <button class="map-btn" onClick={() => { ui.sel = null; mapState.note = ''; }}>✕</button>
                        {mapState.note && <div class="map-note">{mapState.note}</div>}
                    </div>
                )}
                {!sel && !TOUCH && <div class="map-help">Drag to move · wheel to zoom · click a spot or a player to jump there · M or Esc closes</div>}
            </div>
        );
    };
});
