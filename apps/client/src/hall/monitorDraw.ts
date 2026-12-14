// Drawing the station's monitors: Tåg, Just nu (the live map and the line) and Bussar. As on the
// design canvas, each in its own units. What they say comes from monitors.ts.
import { buses, homeBusDelays as busDelays, busNow, homePlan as busPlan } from '../buses/store.ts';
import { reported, timetable, trainsSeen } from '../trains/timetable.ts';
import { serverNow } from '../net/clock.ts';
import { rail } from '../world/rail/railData.ts';
import { busDots, busRows, clock, railAt, REACH, spread, trainRows, trainsOnLine, type BusDot } from './monitors.ts';

type G = CanvasRenderingContext2D;
export type MonitorKind = 'trains' | 'now' | 'buses';
export const isMonitor = (k: string): k is MonitorKind => k === 'trains' || k === 'now' || k === 'buses';
export const MONITORS: Record<MonitorKind, { w: number; h: number }> = { trains: { w: 850, h: 700 }, now: { w: 1000, h: 700 }, buses: { w: 850, h: 700 } };

const HEAD = 'Fredoka, system-ui, sans-serif', BODY = 'Nunito, system-ui, sans-serif';
const BACK = '#131A30', DIM = '#A9B4D0', SOFT = '#C9D1E6', SKY = '#A9D8EE', GOLD = '#F2C14E', RED = '#C9503A', NAVY = '#2E3A5C', CREAM = '#F6EFE4';

/** Where each monitor's text goes: its left edge and how wide it may be. */
const TRAIN_COLS = { time: 36, place: 142, track: 446, train: 528, news: 726 }, BUS_COLS = { time: 36, line: 150, to: 250, bay: 620, news: 706 };

function write(g: G, text: string, x: number, y: number, width = Infinity) {
    let s = text;
    while (g.measureText(s).width > width && s.length > 2) s = `${s.slice(0, -2).trimEnd()}…`;
    g.fillText(s, x, y);
}

function head(g: G, title: string, right: string, w: number, warn = false) {
    g.fillStyle = BACK; g.fillRect(0, 0, w, 700);
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = '#FFFFFF'; g.font = `600 52px ${HEAD}`; g.fillText(title, 36, 72);
    g.fillStyle = warn ? GOLD : SKY; g.font = `600 28px ${BODY}`; g.textAlign = 'right'; g.fillText(right, w - 36, 68); g.textAlign = 'left';
}

const heads = (g: G, y: number, l: [string, number][]) => { g.fillStyle = DIM; g.font = `600 24px ${BODY}`; for (const [t, x] of l) g.fillText(t, x, y); };

function drawTrains(g: G) {
    const now = serverNow(), live = timetable.source === 'live', loading = timetable.source === 'loading', none = loading ? 'Hämtar tågen…' : 'Inga tåg de närmaste timmarna';
    const { leaving, coming } = trainRows(timetable.trains.filter((c) => !c.id.startsWith('dev')), now, 6, 4, reported()), c = TRAIN_COLS;
    head(g, 'Tåg', live || loading ? clock(now) : `${clock(now)} · exempel, inte riktiga tåg`, 850, !live && !loading);
    const rows = (y0: number, l: typeof leaving) => {
        if (!l.length) { g.fillStyle = SOFT; g.font = `600 30px ${BODY}`; g.fillText(none, c.time, y0 + 42); return; }
        l.forEach((r, i) => {
            const y = y0 + 42 + i * 45;
            g.globalAlpha = r.off ? 0.55 : 1;
            g.fillStyle = '#FFFFFF'; g.font = `600 32px ${BODY}`;
            write(g, r.time, c.time, y); write(g, r.place, c.place, y, c.track - c.place - 14); write(g, r.track, c.track, y);
            g.fillStyle = SOFT; g.font = `600 26px ${BODY}`; write(g, r.train, c.train, y, c.news - c.train - 12);
            g.globalAlpha = 1; g.fillStyle = GOLD; g.font = `600 ${r.word ? 26 : 32}px ${BODY}`; write(g, r.news, c.news, y);
        });
    };
    heads(g, 118, [['Avgår', c.time], ['Till', c.place], ['Spår', c.track], ['Tåg', c.train], ['Ny tid', c.news]]);
    rows(122, leaving);
    g.fillStyle = '#3B4770'; g.fillRect(36, 412, 778, 2);
    heads(g, 450, [['Kommer', c.time], ['Från', c.place], ['Spår', c.track], ['Tåg', c.train], ['Ny tid', c.news]]);
    rows(454, coming);
}

function drawBuses(g: G) {
    const p = busPlan(), c = BUS_COLS;
    head(g, 'Bussar', buses.source === 'live' ? 'Från stationen' : 'Från stationen · enligt tidtabell', 850);
    const l = p ? busRows(p, busDelays(), busNow(), 10) : [];
    if (!l.length) { g.fillStyle = SOFT; g.font = `600 32px ${BODY}`; g.fillText('Inga bussar de närmaste timmarna', 36, 160); return; }
    heads(g, 122, [['Avgår', c.time], ['Linje', c.line], ['Mot', c.to], ['Läge', c.bay], ['Ny tid', c.news]]);
    l.forEach((r, i) => {
        const y = 172 + i * 54;
        g.globalAlpha = r.off ? 0.55 : 1;
        g.fillStyle = '#FFFFFF'; g.font = `600 33px ${BODY}`;
        write(g, r.time, c.time, y); write(g, r.to, c.to, y, c.bay - c.to - 14); write(g, r.bay, c.bay, y);
        const w = Math.max(58, g.measureText(r.line).width + 18);
        g.fillStyle = r.town ? RED : CREAM; g.beginPath(); g.roundRect(c.line, y - 33, w, 43, 8); g.fill();
        g.fillStyle = r.town ? '#FFFFFF' : INKED; g.textAlign = 'center'; g.fillText(r.line, c.line + w / 2, y); g.textAlign = 'left';
        g.globalAlpha = 1; g.fillStyle = GOLD; g.font = `600 ${r.off ? 26 : 33}px ${BODY}`; write(g, r.news, c.news, y);
    });
}
const INKED = '#1B2440';

// ---- Just nu ----

type Overview = { minX: number; minZ: number; mpp: number; img: HTMLImageElement };
let overview: Overview | null = null, asked = false;

/** The town map's small picture (tools/scripts/mapimage.ts), fetched the first time the monitor is near. */
function town(): Overview | null {
    if (!asked) {
        asked = true;
        const base = `${import.meta.env.BASE_URL}map/`;
        void fetch(`${base}manifest.json`).then((r) => r.json()).then((m: { minX: number; minZ: number; overview: { file: string; mpp: number } }) => {
            const img = new Image();
            img.onload = () => { overview = { minX: m.minX, minZ: m.minZ, mpp: m.overview.mpp, img }; };
            img.src = base + m.overview.file;
        }).catch(() => { asked = false; });
    }
    return overview;
}

/** The map on the monitor: where it is on it, and the world it shows (x from `x0`, z from `z0`, `k` px a metre). */
const MAP = { x: 14, y: 100, w: 740, h: 586, x0: -2000, z0: -1500, k: 740 / 4000 };

function tag(g: G, text: string, x: number, y: number, back: string, ink = '#FFFFFF') {
    g.font = `600 28px ${BODY}`;
    const w = Math.max(40, g.measureText(text).width + 20);
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(x - w / 2 - 3, y - 22, w + 6, 44, 11); g.fill();
    g.fillStyle = back; g.beginPath(); g.roundRect(x - w / 2, y - 19, w, 38, 9); g.fill();
    g.fillStyle = ink; g.textAlign = 'center'; g.fillText(text, x, y + 10); g.textAlign = 'left';
}

const ring = (g: G, x: number, y: number, r: number, c: string) => {
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill();
    g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
};

function drawNow(g: G) {
    const now = serverNow(), p = busPlan(), live = timetable.source !== 'sample';
    const says = !live ? 'Tågen är exempel, inte riktiga' : buses.source === 'live' ? 'Här är bussarna och tågen' : 'Bussarna enligt tidtabell';
    head(g, 'Just nu', says, 1000, !live);
    const px = (x: number) => MAP.x + (x - MAP.x0) * MAP.k, py = (z: number) => MAP.y + (z - MAP.z0) * MAP.k;
    const trains = trainsOnLine(timetable.trains.filter((c) => !c.id.startsWith('dev')), trainsSeen.list, now);
    g.save();
    g.beginPath(); g.rect(MAP.x, MAP.y, MAP.w, MAP.h); g.clip();
    g.fillStyle = '#DDE7CF'; g.fillRect(MAP.x, MAP.y, MAP.w, MAP.h);
    const o = town();
    if (o) g.drawImage(o.img, px(o.minX), py(o.minZ), o.img.naturalWidth * o.mpp * MAP.k, o.img.naturalHeight * o.mpp * MAP.k);
    if (p) {
        // the lines' ways through town, the town's own on top
        for (const isTown of [false, true]) {
            g.strokeStyle = isTown ? RED : NAVY; g.globalAlpha = 0.5; g.lineWidth = 3; g.lineJoin = 'round';
            const done = new Set<number>();
            for (const t of p.tt.trips) {
                if (done.has(t.sh) || p.tt.routes[t.r]!.town !== isTown) continue;
                done.add(t.sh);
                const l = p.lines[t.sh]!;
                g.beginPath();
                for (let i = 0; i < l.xs.length; i += 3) g.lineTo(px(l.xs[i]!), py(l.zs[i]!));
                g.stroke();
            }
        }
        g.globalAlpha = 1;
    }
    // the station, the trains that are in town, the buses
    g.font = `600 28px ${BODY}`;
    const w = g.measureText('Stationen').width + 24;
    g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(px(0) - w - 22, py(-30) - 21, w, 42, 8); g.fill();
    g.fillStyle = INKED; g.fillText('Stationen', px(0) - w - 10, py(-30) + 10);
    for (const t of trains) {
        const at = railAt(t.s, rail.edges);
        if (!at) continue;
        const x = px(at[0]), y = py(at[1]);
        g.fillStyle = '#FFFFFF'; g.beginPath(); g.roundRect(x - 13, y - 23, 26, 46, 10); g.fill();
        g.fillStyle = GOLD; g.beginPath(); g.roundRect(x - 10, y - 20, 20, 40, 8); g.fill();
    }
    const dots = p ? busDots(p, busDelays(), busNow()) : [];
    const tags: { d: BusDot; x: number; y: number }[] = [];
    for (const d of dots) {
        // one beyond the map's edge waits at it
        const x = Math.max(MAP.x + 14, Math.min(MAP.x + MAP.w - 14, px(d.x))), y = Math.max(MAP.y + 14, Math.min(MAP.y + MAP.h - 14, py(d.z)));
        ring(g, x, y, 9, d.town ? RED : NAVY);
        tags.push({ d, x, y });
    }
    // their numbers beside them, moved down where two would meet
    tags.sort((a, b) => a.y - b.y || a.x - b.x);
    const put: { x: number; y: number }[] = [];
    for (const { d, x, y } of tags) {
        const side = x > MAP.x + MAP.w - 110 ? -1 : 1, tx = x + side * 52;
        let ty = Math.max(MAP.y + 26, Math.min(MAP.y + MAP.h - 26, y));
        for (let i = 0; i < 12 && put.some((q) => Math.abs(q.x - tx) < 84 && Math.abs(q.y - ty) < 46); i++) ty += ty > MAP.y + MAP.h - 80 ? -47 * (i + 1) : 47;
        put.push({ x: tx, y: ty });
        tag(g, d.line, tx, ty, d.town ? RED : NAVY);
    }
    g.restore();

    // the line through town: Diö 10 km north, Killeberg 9 km south
    const X = 772, top = 148, bottom = 640, mid = (top + bottom) / 2, ly = (s: number) => mid - (s / REACH) * ((bottom - top) / 2);
    g.fillStyle = SOFT; g.font = `600 26px ${BODY}`; g.fillText('mot Stockholm', X, 126); g.fillText('mot Malmö', X, 684);
    g.fillStyle = '#5A678F'; g.fillRect(X + 11, top, 6, bottom - top);
    for (const [s, r] of [[10_300, 8], [0, 12], [-8_800, 8]] as const) { g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(X + 14, ly(s), r, 0, 7); g.fill(); g.fillStyle = BACK; g.beginPath(); g.arc(X + 14, ly(s), r - 4, 0, 7); g.fill(); }
    const l = trains.slice(0, 5), H = 66, ys = spread(l.map((t) => ly(t.s)), H, top + 24, bottom - 24);
    // a place's name shows where no train's does
    g.fillStyle = '#FFFFFF';
    for (const [name, s, f] of [['Diö', 10_300, 26], ['Älmhult', 0, 30], ['Killeberg', -8_800, 26]] as const) {
        if (ys.some((y) => Math.abs(y - ly(s)) < 52)) continue;
        g.font = `600 ${f}px ${BODY}`; g.fillText(name, X + 42, ly(s) + 10);
    }
    l.forEach((t, i) => {
        g.fillStyle = GOLD; g.beginPath(); g.roundRect(X + 3, ly(t.s) - 20, 22, 40, 8); g.fill();
        g.font = `600 26px ${BODY}`; write(g, t.product === 'SJ Snabbtåg' ? `SJ ${t.ident}` : t.product, X + 42, ys[i]! - 4, 172);
        g.font = `600 22px ${BODY}`; write(g, t.say, X + 42, ys[i]! + 22, 172);
    });
}

/** What decides whether a monitor is drawn anew: the minute, what has been heard, and for the map every other second when somebody is near. */
export function monitorKey(kind: MonitorKind, near: boolean): string {
    const now = serverNow();
    if (kind === 'now') return `${Math.floor(now / (near ? 2000 : 15_000))}|${!!town()}|${buses.ready}`;
    return `${Math.floor((kind === 'trains' ? now : busNow()) / 10_000)}|${kind === 'trains' ? timetable.version : `${buses.version}|${buses.ready}`}`;
}

export function drawMonitor(g: G, kind: MonitorKind) {
    if (kind === 'trains') drawTrains(g); else if (kind === 'buses') drawBuses(g); else drawNow(g);
}
