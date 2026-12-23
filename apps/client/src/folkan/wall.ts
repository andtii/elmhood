// Folkets Hus' posters and programme board, hung where its tile says (town/tiles/+1_+2): one canvas
// and one mesh for the board and one for the posters (as one they were 15 MB to send to the graphics card at once). The faces are unlit, so they shine like the lit showcases
// they are, at night too. Redrawn only when the programme changes or the day does, never per frame.
// The tile draws the cases round them; this draws only what is behind their glass.
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { canvasPicture, repaint } from '@elmhood/town-kit';
import { comingWeek, type FolkanShow } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { localDay } from '../events/format.ts';
import { drawBoard, drawPoster } from './draw.ts';
import { boardRows, pickPosters } from './pick.ts';
import { PATIENCE } from '../world/pictures.ts';
import { folkanData, folkanPicture, folkanWaits, watchFolkan } from './store.ts';

/** A face on a wall: its middle (world), which way it looks (unit, horizontal), its size (m). */
export type FolkanPanel = { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number };
/** What a wall holds: a programme board, posters (POSTERS_MAX different ones; more panels show them again). */
export type FolkanWall = { board?: FolkanPanel; posters: FolkanPanel[] };

export const POSTERS_MAX = 4;
const ROWS_MAX = 8;
const SIZE = 2048, BOARD_H = 1024, SLOT_W = SIZE / POSTERS_MAX, SLOT_H = 768;
/** how far in front of the wall the faces stand (m) */
const OUT = 0.006;

/** Its canvas' rectangle for a panel, a poster's in its slot; its shape the panel's. */
function regionOf(p: FolkanPanel, board: boolean, slot: number) {
    if (board) { const h = Math.min(BOARD_H, Math.round(SIZE * p.h / p.w)); return { x: 0, y: 0, w: Math.round(Math.min(SIZE, BOARD_H * p.w / p.h)), h }; }
    const w = Math.min(SLOT_W, Math.round(SLOT_H * p.w / p.h));
    return { x: slot * SLOT_W, y: 0, w, h: Math.min(SLOT_H, Math.round(w * p.h / p.w)) };
}

type Face = { p: FolkanPanel; r: { x: number; y: number; w: number; h: number } };

/** Faces painted on one canvas of `high`, as one mesh. */
function sheetOf(name: string, faces: Face[], high: number, paint: (g: CanvasRenderingContext2D) => void) {
    const pos = new Float32Array(faces.length * 12), uv = new Float32Array(faces.length * 8), idx: number[] = [];
    faces.forEach(({ p, r }, i) => {
        // right as seen from in front: (nz, -nx)
        const rx = p.nz, rz = -p.nx;
        const cx = p.x + p.nx * OUT, cz = p.z + p.nz * OUT;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        corners.forEach(([sx, sy], k) => {
            pos.set([cx + rx * sx * p.w / 2, p.y + sy * p.h / 2, cz + rz * sx * p.w / 2], i * 12 + k * 3);
            const u = (r.x + (sx > 0 ? r.w : 0)) / SIZE, v = 1 - (r.y + (sy > 0 ? 0 : r.h)) / high;
            uv.set([u, v], i * 8 + k * 2);
        });
        idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('uv', new BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    const tex = canvasPicture(SIZE, high, paint, 8, 'seen')!, mat = new MeshBasicMaterial({ map: tex, toneMapped: false }), mesh = new Mesh(geo, mat);
    mesh.name = name;
    return { mesh, tex, dispose() { geo.dispose(); mat.dispose(); tex.dispose(); } };
}

/** Build the faces; mount `object`, call `dispose` when done. */
export function folkanWall(spec: FolkanWall): { object: Object3D; dispose(): void } {
    const slots = Math.min(POSTERS_MAX, spec.posters.length), board = spec.board && { p: spec.board, r: regionOf(spec.board, true, 0) };
    const posters = spec.posters.map((p, i) => ({ p, r: regionOf(p, false, i % POSTERS_MAX) }));
    const thisWeek = (now: number) => comingWeek(folkanData.shows, now);
    // what the picture depends on: the programme, the day (Idag / Imorgon), the shows gone by
    const keyOf = (now: number, week: FolkanShow[]) => `${folkanData.version}:${localDay(now)}:${week.length}`;
    let drawn = keyOf(serverNow(), thisWeek(serverNow()));
    const sheets: ReturnType<typeof sheetOf>[] = [];
    if (board) sheets.push(sheetOf('folkan-board', [board], BOARD_H, (g) => {
        const now = serverNow(), week = thisWeek(now), rows = folkanData.source === 'live' ? boardRows(week, now, ROWS_MAX) : [];
        drawBoard(g, board.r, rows, Math.max(0, week.length - rows.length));
    }));
    if (slots) sheets.push(sheetOf('folkan-posters', posters, SLOT_H, (g) => {
        const week = thisWeek(serverNow()), chosen = folkanData.source === 'live' ? pickPosters(week, slots) : [];
        // (a panel that shows a slot again: drawn once)
        posters.slice(0, slots).forEach(({ r }, k) => { const show = chosen[k] ?? null; drawPoster(g, r, show, week, show ? folkanPicture(show) : null); });
    }));
    const object = new Group();
    object.add(...sheets.map((s) => s.mesh));
    // sent to the graphics card when they first show: not before our server has answered, and the posters' pictures with
    // them unless they are slow, so they go once and not three times
    object.visible = false;
    let late: ReturnType<typeof setTimeout> | undefined;
    const draw = () => {
        const now = serverNow(), key = keyOf(now, thisWeek(now));
        if (key !== drawn) { drawn = key; for (const s of sheets) repaint(s.tex); }
        if (object.visible || folkanData.source === 'none') return;
        if (folkanWaits()) late ??= setTimeout(() => { object.visible = true; }, PATIENCE); else object.visible = true;
    };
    draw();

    const stop = watchFolkan(draw);
    // a show that has begun goes off the board, and a new day says Idag: look every ten minutes
    const timer = window.setInterval(draw, 600000);
    return {
        object,
        dispose() { stop(); clearTimeout(late); clearInterval(timer); for (const s of sheets) s.dispose(); },
    };
}
