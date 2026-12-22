// Historiken in kommunhuset (AGENTS.md section 41): the timeline wall, a card for every piece of news
// there has been, and the kiosk where it is browsed (HistoryView.tsx). Nothing of it exists until
// the player comes near: then the walls' canvases are made, the list is asked for (it is in the
// build) and the small pictures are fetched; walking away lets it all go. The panes and the kiosk
// come from the tile's hall (`history` and `kiosk` screens, types.ts).
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { BoxGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3 } from 'three';
import { NEWS_PATH, type News } from '@elmhood/protocol';
import { TOUCH } from '../device.ts';
import { mapState } from '../map/store.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { serverNow } from '../net/clock.ts';
import { me } from '../state.ts';
import { fontsReady } from './draw.ts';
import { aimAt, boardNormal, boardPoint } from './geom.ts';
import { kioskInReach, newestFirst, paneGrid, shortDay, wallCardAt, wallColumns, wallStart, type Column } from './history.ts';
import { drawKiosk, drawWall, KIOSK_UNITS } from './historyDraw.ts';
import { historyUi, kioskSpot } from './historyUi.ts';
import { knownHalls } from './Halls.tsx';
import { loadNews, wishes, wishesRev } from './wishes.ts';
import { Pictures } from '../world/pictures.ts';
import type { Hall, HallScreen } from './types.ts';

/** Made within this of the room's middle (m), let go beyond DROP. */
const BUILD = 40, DROP = 65;
/** How near one aims at a card on the wall (m). */
const REACH = 5;
/** Canvas pixels per metre of wall, and at most per pane. */
const PX = 440, PX_MOST = 1700;
/** The kiosk shows each piece this long (ms), the same for everyone. */
const KIOSK_EVERY = 6000;

type Face = { s: HallScreen; canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; tex: CanvasTexture; k: number; drawn: string };
type Built = { root: Group; walls: Face[]; kiosks: Face[] };
type Site = { hall: Hall; walls: HallScreen[]; kiosks: HallScreen[]; centre: [number, number]; built: Built | null };

const dark = new MeshBasicMaterial({ color: '#1a1c21' });
/** the kiosk's console: a blue-grey that reads as a shape in the room's light */
const shell = new MeshBasicMaterial({ color: '#4a5468' });
const gold = new MeshBasicMaterial({ color: '#c9a24a' });

function face(s: HallScreen, px: number, aspect: number): Face {
    const canvas = document.createElement('canvas');
    canvas.width = px; canvas.height = Math.round(px * aspect);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace; tex.anisotropy = 8;
    return { s, canvas, g: canvas.getContext('2d')!, tex, k: 0, drawn: '' };
}

/** A pane on the wall: the picture's plane a hair in front of it, in a thin dark frame. */
function wallMesh(f: Face, root: Group) {
    const s = f.s, n = boardNormal(s), c = boardPoint(s, 0.5, 0.5), g = new Group();
    const frame = new Mesh(new BoxGeometry(s.width + 0.04, s.height + 0.04, 0.02), dark);
    frame.position.z = 0.01;
    const pic = new Mesh(new PlaneGeometry(s.width, s.height), new MeshBasicMaterial({ map: f.tex, toneMapped: false }));
    pic.position.z = 0.022;
    g.add(frame, pic);
    g.position.set(...c);
    g.rotation.y = Math.atan2(n[0], n[2]);
    root.add(g);
}

/** The kiosk: a console standing on the floor, its screen leaning back a little at the top. */
function kioskMesh(f: Face, floorY: number, root: Group) {
    const s = f.s, n = boardNormal(s), foot = boardPoint(s, 0.5, 0), g = new Group();
    const low = s.origin[1] - floorY, lean = 0.22;
    const body = new Mesh(new BoxGeometry(s.width * 0.72, low, 0.34), shell);
    body.position.set(0, -low / 2, -0.2);
    const trim = new Mesh(new BoxGeometry(s.width * 0.72 + 0.01, 0.04, 0.35), gold);
    trim.position.set(0, -low + 0.12, -0.2);
    const head = new Group();
    head.rotation.x = -lean;
    const bezel = new Mesh(new BoxGeometry(s.width + 0.08, s.height + 0.08, 0.07), shell);
    bezel.position.set(0, s.height / 2, -0.035);
    const screen = new Mesh(new PlaneGeometry(s.width, s.height), new MeshBasicMaterial({ map: f.tex, toneMapped: false }));
    screen.position.set(0, s.height / 2, 0.002);
    head.add(bezel, screen);
    g.add(body, trim, head);
    g.position.set(foot[0], foot[1], foot[2]);
    g.rotation.y = Math.atan2(n[0], n[2]);
    root.add(g);
}

export const History = component((ctx) => {
    const three = useThree(), root = new Group();
    root.name = 'history';
    const sites: Site[] = [], seen = new Set<Hall>();
    const eye = new Vector3(), dir = new Vector3();
    let lettered = 0, loaded = 0;
    const pictures = new Pictures(() => { loaded++; });
    let layoutRev = -1, layout: { panes: Column[][]; more: number } = { panes: [], more: 0 };

    void fontsReady().then(() => { lettered = 1; });

    /** a small picture, once it has come (`.small.jpg`, a few kB; the large one if it has none) */
    const picture = (id: string) => pictures.get(`${NEWS_PATH}/${id}${wishes.all.find((n) => n.id === id)?.small ? '.small' : ''}.jpg`);
    const pic = (id: string) => (wishes.all.find((n) => n.id === id)?.picture ? picture(id) : null);

    const build = (site: Site): Built => {
        const b: Built = { root: new Group(), walls: [], kiosks: [] };
        for (const s of site.walls) {
            const f = face(s, Math.min(PX_MOST, Math.round(s.width * PX)), s.height / s.width);
            f.k = f.canvas.width / (s.width * 100);
            wallMesh(f, b.root);
            b.walls.push(f);
        }
        for (const s of site.kiosks) {
            const f = face(s, 640, KIOSK_UNITS.h / KIOSK_UNITS.w);
            f.k = f.canvas.width / KIOSK_UNITS.w;
            kioskMesh(f, site.hall.floorY, b.root);
            b.kiosks.push(f);
        }
        root.add(b.root);
        return b;
    };

    const drop = (site: Site) => {
        const b = site.built;
        if (!b) return;
        root.remove(b.root);
        b.root.traverse((o) => {
            if (!(o instanceof Mesh)) return;
            o.geometry.dispose();
            const m = o.material as MeshBasicMaterial;
            if (m !== dark && m !== gold && m !== shell) m.dispose();
        });
        for (const f of [...b.walls, ...b.kiosks]) { f.tex.dispose(); f.canvas.width = f.canvas.height = 0; }
        site.built = null;
        if (!sites.some((s) => s.built)) { pictures.clear(); layoutRev = -1; }
    };

    const paint = (f: Face, key: string, draw: () => void) => {
        f.drawn = key;
        f.g.setTransform(f.k, 0, 0, f.k, 0, 0);
        draw();
        f.tex.needsUpdate = true;
    };

    if (import.meta.env.DEV) (window as unknown as { __history: unknown }).__history = { sites, historyUi, layout: () => layout };

    useTimedFrame('historiken', () => {
        for (const h of knownHalls) {
            if (seen.has(h)) continue;
            seen.add(h);
            const walls = (h.screens ?? []).filter((s) => s.kind === 'history'), kiosks = (h.screens ?? []).filter((s) => s.kind === 'kiosk');
            if (!walls.length && !kiosks.length) continue;
            const all = [...walls, ...kiosks];
            const k = kiosks[0];
            if (k && !kioskSpot.at) {
                // forward is (−sin yaw, −cos yaw): towards the screen, against its normal
                const n = boardNormal(k), c = boardPoint(k, 0.5, 0, 2);
                kioskSpot.at = { x: c[0], z: c[2], yaw: Math.atan2(n[0], n[2]) };
            }
            sites.push({ hall: h, walls, kiosks, built: null, centre: [all.reduce((t, s) => t + s.origin[0], 0) / all.length, all.reduce((t, s) => t + s.origin[2], 0) / all.length] });
        }
        let card = '', near = false;
        if (sites.length) {
            const cam = three.camera!;
            cam.getWorldPosition(eye);
            cam.getWorldDirection(dir);
            for (const site of sites) {
                const d = Math.hypot(site.centre[0] - me.position.x, site.centre[1] - me.position.z);
                if (d > DROP) { drop(site); continue; }
                if (d > BUILD && !site.built) continue;
                site.built ??= build(site);
                void loadNews();
                const b = site.built;
                if (layoutRev !== wishesRev.v) {
                    layoutRev = wishesRev.v;
                    layout = wallColumns(wishes.all, site.walls.map((s) => paneGrid(s.width, s.height)));
                }
                // in front of a kiosk: the prompt, and no card on the wall behind it
                for (const f of b.kiosks) {
                    const s = f.s, n = boardNormal(s), c = boardPoint(s, 0.5, 0);
                    if (!mapState.open && Math.abs(me.position.y - site.hall.floorY) < 1.5 && kioskInReach(me.position.x, me.position.z, me.yaw, c[0], c[2], n[0], n[2])) near = true;
                }
                if (!near) b.walls.forEach((f, i) => {
                    const hit = card ? null : aimAt(f.s, [eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], REACH);
                    const n = hit ? wallCardAt(layout.panes[i] ?? [], f.s.width, f.s.height, hit.u, hit.v) : null;
                    if (n?.at) card = n.id;
                });
                // one pane a frame: each is painted and sent to the graphics card whole
                let painted = false;
                b.walls.forEach((f, i) => {
                    // (the card one looks at is lit on its own pane: the others stay as they are)
                    const lit = (layout.panes[i] ?? []).some((c) => c.items.some((n) => n.id === card)) ? card : '';
                    const key = `${lettered}|${layoutRev}|${loaded}|${lit}`;
                    if (key === f.drawn || painted) return;
                    painted = true;
                    const w = f.s.width * 100, h = f.s.height * 100;
                    const st = wallStart(layout.panes), start = st.pane === i ? st.col : st.pane >= 0 && st.pane < i ? 0 : -1;
                    paint(f, key, () => drawWall(f.g, w, h, layout.panes[i] ?? [], pic, { start, last: i === b.walls.length - 1, aimed: card, more: layout.more }));
                });
                const list = newestFirst(wishes.all), up: News | null = list.length ? list[Math.floor(serverNow() / KIOSK_EVERY) % list.length]! : null;
                const img = up?.picture ? picture(up.id) : null;
                for (const f of b.kiosks) {
                    const key = `${lettered}|${layoutRev}|${up?.id}|${!!img}`;
                    if (key !== f.drawn) paint(f, key, () => drawKiosk(f.g, up, list.length, list.length ? shortDay(list.at(-1)!.date) : '', img, TOUCH ? '' : 'O'));
                }
            }
        }
        if (historyUi.near !== near) historyUi.near = near;
        if (historyUi.card !== card) historyUi.card = card;
    });

    ctx.onUnmounted(() => {
        for (const s of sites) drop(s);
        historyUi.near = false; historyUi.card = '';
    });
    return () => <primitive object={root} />;
});
