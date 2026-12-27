// The board of the trains that go by a place along the line: when each is there, how long that is, which way and where to, and its
// time in Älmhult's timetable. A screen that shines, which the lookout towers hang up (world/lookout/): it keeps itself
// up to date while somebody near has it in view, and is painted only when what it says has changed. What it says: passing.ts.
import { Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { canvasPicture, repaint } from '@elmhood/town-kit';
import { lampMap } from '../sky/worldShading.ts';
import { BODY, DIM, fontsReady, GOLD, head, HEAD, heads, RULE, SKY, SOFT, write, type G } from '../world/boardDraw.ts';
import { currentPlans } from './carPose.ts';
import { passings, passRows, type PassRow } from './passing.ts';
import { reported, serverNow, timetable } from './timetable.ts';

/** Its own units: so wide and high, and so many trains. */
const W = 1200, H = 700, ROWS = 6;
const COLS = { time: 36, left: 172, way: 336, to: 380, train: 652, station: 948, news: 1046 };
/** Kept up to date within this of the camera (m), looked at so often (ms). */
const NEAR = 45, EVERY = 1000;
const fmt = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Stockholm', hour: '2-digit', minute: '2-digit' });

/** An arrow in the row at y: north is up, as on a map. */
function arrow(g: G, x: number, y: number, up: boolean) {
    const s = up ? 1 : -1, m = y - 13;
    g.beginPath(); g.moveTo(x + 13, m - 16 * s); g.lineTo(x + 26, m + 2 * s); g.lineTo(x + 17, m + 2 * s); g.lineTo(x + 17, m + 16 * s); g.lineTo(x + 9, m + 16 * s); g.lineTo(x + 9, m + 2 * s); g.lineTo(x, m + 2 * s); g.closePath(); g.fill();
}

/** What it says of its trains: beside the clock when there is something to know of them all, where there is none, and two lines at its foot. */
export type BoardWords = { warn?: string; none: string; foot: [string, string] };
const MAIN: BoardWords = {
    none: 'Inga tåg de närmaste timmarna',
    foot: ['Tiderna räknas ut från tågen och kan ändras. Tåg som inte stannar i Älmhult', 'syns först när de är nära. Godstågen finns inte i tidtabellen.'],
};

type Says = { clock: string; source: string; rows: PassRow[] };
function draw(g: G, { clock, source, rows }: Says, words: BoardWords) {
    const warn = words.warn ?? (source === 'live' || source === 'loading' ? '' : 'exempel, inte riktiga tåg'), c = COLS;
    head(g, 'Tåg som passerar här', warn ? `${clock} · ${warn}` : clock, W, !!warn, H);
    heads(g, 122, [['Här', c.time], ['Om', c.left], ['Mot', c.way], ['Tåg', c.train], ['Älmhult', c.station]]);
    if (!rows.length) { g.fillStyle = SOFT; g.font = `600 36px ${BODY}`; g.fillText(source === 'loading' ? 'Hämtar tågen…' : words.none, c.time, 190); }
    rows.forEach((r, i) => {
        const y = 184 + i * 72;
        if (r.soon) { g.fillStyle = '#2A3763'; g.beginPath(); g.roundRect(20, y - 48, W - 40, 68, 14); g.fill(); }
        g.fillStyle = '#FFFFFF'; g.font = `600 44px ${HEAD}`; write(g, r.time, c.time, y);
        g.fillStyle = r.soon ? GOLD : SKY; g.font = `600 34px ${BODY}`; write(g, r.left, c.left, y, c.way - c.left - 10);
        g.fillStyle = r.north ? SKY : GOLD; arrow(g, c.way, y, r.north);
        g.fillStyle = '#FFFFFF'; g.font = `600 36px ${BODY}`; write(g, r.to, c.to, y, c.train - c.to - 14);
        g.fillStyle = SOFT; g.font = `600 28px ${BODY}`; write(g, r.train, c.train, y, c.station - c.train - 14); write(g, r.station, c.station, y);
        g.fillStyle = r.made ? DIM : GOLD; g.font = `600 24px ${BODY}`; write(g, r.made ? 'Påhittad tid' : r.news, r.made ? c.station : c.news, y, W - 24 - (r.made ? c.station : c.news));
    });
    g.fillStyle = RULE; g.fillRect(36, 596, W - 72, 2);
    g.fillStyle = DIM; g.font = `600 24px ${BODY}`;
    words.foot.forEach((t, i) => write(g, t, 36, 634 + i * 34, W - 72));
}

/** The board of the trains by (x, z), `width` metres wide (its height follows), facing +z in its own frame. Null where nothing can be painted (tests). */
export function passBoard(x: number, z: number, width: number, words = MAIN): { mesh: Mesh; height: number; dispose(): void } | null {
    let says: Says = { clock: '', source: 'loading', rows: [] }, was = '', looked = -Infinity, lettered = false;
    const k = 1.25, height = (width * H) / W;
    const tex = canvasPicture(W * k, H * k, (g) => { g.setTransform(k, 0, 0, k, 0, 0); draw(g, says, words); }, 8, 'seen');
    if (!tex) return null;
    const look = () => {
        const now = serverNow();
        says = { clock: fmt.format(new Date(now)), source: timetable.source, rows: passRows(passings(currentPlans(), x, z, now), now, reported(), ROWS) };
        const key = JSON.stringify([says, lettered]);
        if (key !== was) { was = key; repaint(tex); }
    };
    void fontsReady().then(() => { lettered = true; });
    const geo = new PlaneGeometry(width, height), mat = new MeshBasicMaterial({ map: tex, toneMapped: false }), mesh = new Mesh(geo, mat);
    mesh.name = 'pass-board';
    mesh.onBeforeRender = (_r, _s, camera) => {
        // (it shines, less in the dark)
        mat.color.setScalar(1 - 0.3 * lampMap.w);
        const e = camera.matrixWorld.elements, m = mesh.matrixWorld.elements, t = performance.now();
        if (t - looked < EVERY || (was && Math.hypot(e[12]! - m[12]!, e[13]! - m[13]!, e[14]! - m[14]!) > NEAR)) return;
        looked = t;
        look();
    };
    return { mesh, height, dispose() { geo.dispose(); mat.dispose(); tex.dispose(); } };
}
