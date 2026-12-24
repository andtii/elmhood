// The boards in a hall that show where the wishes are (AGENTS.md section 41): Planeras, Byggs nu and
// Nytt, and the model of the town on its table; and the monitors with trains and buses in the
// station's waiting hall (monitorDraw.ts). Each board is one canvas, drawn anew only when what
// it shows changes and only while you are near. What you look at goes to `screenUi` (wishes.ts);
// ScreenHud.tsx is the page's half.
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BoxGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three';
import { NEWS_PATH } from '@elmhood/protocol';
import { keyName } from '../hud/Key.tsx';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { aimAt, boardNormal, boardPoint } from './geom.ts';
import { cardAt, newsUp, NEWS_MOST, rowsUp } from './boards.ts';
import { drawBuilding, drawNews, drawPlanned, fontsReady, UNITS } from './draw.ts';
import { drawMonitor, isMonitor, monitorKey, MONITORS } from './monitorDraw.ts';
import { knownHalls } from './Halls.tsx';
import { heldSheet, newSheet, type Sheet } from './sheet.ts';
import { ModelTable } from './townModel.ts';
import { screenUi, watchWishes, wishes, wishesRev } from './wishes.ts';
import type { Hall, HallScreen } from './types.ts';

/** There within this of the player, kept up to date within DRAW (m). */
const SHOW = 90, DRAW = 35;
/** How near one aims at a card or the big screen (m). */
const REACH = 6.5;
/** Canvas pixels per metre, and at most. */
const PX = 420, PX_MOST = 1600;
/** The monitors' small text needs more. */
const MONITOR_PX = 540;

// (Historiken's wall and kiosk are History.tsx's)
const unitsOf = (kind: HallScreen['kind']): { w: number; h: number } | undefined => (isMonitor(kind) ? MONITORS[kind] : kind === 'history' || kind === 'kiosk' ? undefined : UNITS[kind]);

/** `on`: what it is drawn on, while somebody is within SHOW of it. */
type View = { s: HallScreen; group: Group; on: Sheet | null; size: [number, number]; face: Mesh; mat: MeshBasicMaterial; drawn: string; k: number };

function screenView(s: HallScreen): View {
    const units = unitsOf(s.kind)!, px = Math.min(PX_MOST, Math.round(s.width * (isMonitor(s.kind) ? MONITOR_PX : PX)));
    // a screen shines; the magnet board hangs in the room's own light, the same day and night
    const mat = new MeshBasicMaterial({ toneMapped: false, color: s.kind === 'planned' ? '#e2e0da' : '#ffffff' });
    const group = new Group(), n = boardNormal(s), yaw = Math.atan2(n[0], n[2]), c = boardPoint(s, 0.5, 0.5);
    const thick = s.kind === 'planned' ? 0.03 : 0.07, rim = s.kind === 'planned' ? 0 : 0.03;
    const back = new Mesh(new BoxGeometry(s.width + rim * 2, s.height + rim * 2, thick), new MeshBasicMaterial({ color: s.kind === 'planned' ? '#a98a5e' : '#1a1c21' }));
    back.position.set(0, 0, thick / 2);
    const face = new Mesh(new PlaneGeometry(s.width, s.height), mat);
    face.position.set(0, 0, thick + 0.004);
    face.visible = false;
    group.add(back, face);
    group.position.set(...c);
    group.rotation.y = yaw;
    return { s, group, on: null, size: [px, Math.round((px * units.h) / units.w)], face, mat, drawn: '', k: px / units.w };
}

/** Its sheet, `d` metres off: made, kept or let go of. */
function hold(v: View, d: number) {
    const on = heldSheet(v.on, d, SHOW, () => newSheet(...v.size, 8));
    if (on === v.on) return;
    v.on = on; v.drawn = '';
    v.mat.map = on?.tex ?? null;
    v.mat.needsUpdate = true;   // (a shader may have been made for it without a picture: shadersAhead.ts)
    v.face.visible = !!on;
}

function paint(v: View, key: string, draw: (g: CanvasRenderingContext2D) => void) {
    const { g, tex } = v.on!;
    v.drawn = key;
    g.setTransform(v.k, 0, 0, v.k, 0, 0);
    draw(g);
    tex.needsUpdate = true;
}

export const Screens = component((ctx) => {
    const three = useThree(), root = new Group();
    root.name = 'hall-screens';
    const views: View[] = [], tables: ModelTable[] = [], seen = new Set<Hall>();
    const eye = new Vector3(), dir = new Vector3();
    const pictures = new Map<string, { img: HTMLImageElement; ok: boolean }>();
    let lettered = 0;

    const far = (p: readonly number[]) => Math.hypot(p[0]! - me.position.x, p[2]! - me.position.z);
    const stop = watchWishes(() => views.some((v) => !isMonitor(v.s.kind) && far(v.s.origin) < DRAW + 25));
    void fontsReady().then(() => { lettered = 1; });

    /** the picture of a piece of news, once it has come */
    const picture = (id: string) => {
        let p = pictures.get(id);
        if (!p) {
            p = { img: new Image(), ok: false };
            const q = p;
            q.img.onload = () => { q.ok = true; };
            q.img.src = `${NEWS_PATH}/${id}.jpg`;
            pictures.set(id, q);
        }
        return p.ok ? p.img : null;
    };

    if (import.meta.env.DEV) (window as unknown as { __screens: unknown }).__screens = { views, tables, wishes, screenUi };

    useTimedFrame('tavlor', () => {
        for (const h of knownHalls) {
            if (seen.has(h)) continue;
            seen.add(h);
            // (a tile may have screens this client doesn't know yet)
            for (const s of (h.screens ?? []).filter((x) => unitsOf(x.kind))) { const v = screenView(s); views.push(v); root.add(v.group); }
            if (h.model) { const t = new ModelTable(h.model); tables.push(t); root.add(t.group); }
        }
        if (!views.length) return;
        const cam = three.camera!, now = serverNow();
        cam.getWorldPosition(eye);
        cam.getWorldDirection(dir);
        const up = newsUp(wishes.news, now);
        let wish = 0, news = '', looking = false;
        for (const v of views) {
            const d = far(v.s.origin);
            v.group.visible = d < SHOW;
            hold(v, d);
            // (once as it comes, so it isn't blank from afar)
            if (d >= SHOW || (d > DRAW && v.drawn)) continue;
            if (isMonitor(v.s.kind)) {
                const kind = v.s.kind, key = `${lettered}|${monitorKey(kind, d < 12)}`;
                if (key !== v.drawn) paint(v, key, (g) => drawMonitor(g, kind));
                continue;
            }
            const hit = d < REACH + v.s.width ? aimAt(v.s, [eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], REACH) : null;
            if (hit) looking = true;
            let key = `${lettered}|${wishesRev.v}`, draw: (g: CanvasRenderingContext2D) => void;
            if (v.s.kind === 'planned') {
                const i = hit ? cardAt(wishes.board.planned.length, hit.u, hit.v) : -1;
                const at = wishes.board.planned[i]?.n ?? 0;
                if (at) wish = at;
                key += `|${at}`;
                draw = (g) => drawPlanned(g, wishes.board, wishes.dots, at);
            } else if (v.s.kind === 'building') {
                const rows = rowsUp(wishes.board, now);
                key += `|${JSON.stringify(rows)}`;
                draw = (g) => drawBuilding(g, rows);
            } else {
                const pic = up?.picture ? picture(up.id) : null;
                if (hit && up?.at) news = up.id;
                key += `|${up?.id}|${!!pic}|${keyName('O')}`;
                draw = (g) => drawNews(g, up, wishes.news.slice(0, NEWS_MOST), wishes.board.told, pic, keyName('O'));
            }
            if (key !== v.drawn) paint(v, key, draw);
        }
        if (screenUi.wish !== wish) screenUi.wish = wish;
        if (screenUi.news !== news) screenUi.news = news;
        if (screenUi.looking !== looking) screenUi.looking = looking;
        for (const t of tables) {
            const d = far(t.at.centre);
            t.group.visible = d < DRAW;
            if (d > 16) continue;
            t.load();
            t.mark(wishes.news, up?.id ?? '', wishes.board.building);
            t.blink(now);
        }
    });

    ctx.onUnmounted(() => {
        stop();
        for (const t of tables) t.dispose();
        for (const v of views) {
            v.group.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
            v.on?.drop();
        }
    });
    return () => <primitive object={root} />;
});
