// Rooms you can walk into (town/tiles/<id>/halls.ts): their notice boards with everyone's sticky
// notes, sliding glass doors that open as you come near, and the view going first-person while
// you are inside, so the room feels like a room. The HUD half (writing, reading, @mentions) is
// HallHud.tsx; both share `hallUi` (notes.ts).
import { component } from 'sigx';
import { useThree } from '@sigx/three';
import { useTimedFrame } from '../meter/timing.ts';
import {
    BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3,
} from 'three';
import type { GenTile } from '@elmhood/town-kit';
import { hud, jumpWait, me, savedInstead, teleport, travel } from '../state.ts';
import { heightAt, sampleGrid } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { noGrass } from '../world/nature/noGrass.ts';
import { aimAt, boardNormal, boardPoint, doorWanted, fitOnBoard, floorOver, inHall, NOTE_SIZE, noteAt, perched, trappedUnder, wayOut } from './geom.ts';
import { drag, hallUi, notes, notesRev, redraw, watchNotes } from './notes.ts';
import { isSwim } from '../swim/rules.ts';
import { cellUv, drawNote, newAtlas, rowsFor } from './atlas.ts';
import { heldRows, type Sheet } from './sheet.ts';
import { wishes, ticketsRev } from './wishes.ts';
import type { Hall, HallBoard, HallDoor } from './types.ts';
import { hallsByTile, hallsOf } from './found.ts';


/** Every hall found so far (tiles load as you move), for the HUD and the poller. */
export const knownHalls: Hall[] = [];
/** Where you aim on the current board (0..1), updated every frame; -1 when not aiming at it. */
export const aim = { board: null as HallBoard | null, u: -1, v: -1 };

const SHOW = 120;          // metres: boards and doors are drawn within this of the player
const NEAR_POLL = 60;      // metres: poll notes often within this of a hall

type BoardView = { board: HallBoard; group: Group; notes: Mesh<BufferGeometry, MeshBasicMaterial>; atlas: Sheet | null; rows: number; rev: number };
type DoorView = { door: HallDoor; leaves: Group[]; open: number };

// a hall is lit the same day and night, whatever the sky does
const corkMat = new MeshBasicMaterial({ color: '#b98a5a' });
const frameMat = new MeshBasicMaterial({ color: '#6b4a2e' });
const glassMat = new MeshStandardMaterial({ color: '#cfe6ee', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false });
const aluMat = new MeshStandardMaterial({ color: '#b9bec2', roughness: 0.35, metalness: 0.7 });

function boardGroup(b: HallBoard): BoardView {
    const group = new Group();
    const n = boardNormal(b);
    const yaw = Math.atan2(n[0], n[2]);
    const centre = boardPoint(b, 0.5, 0.5, 0);
    const back = new Mesh(new BoxGeometry(b.width + 0.12, b.height + 0.12, 0.05), frameMat);
    back.position.set(centre[0] + n[0] * 0.025, centre[1], centre[2] + n[2] * 0.025);
    back.rotation.y = yaw;
    const cork = new Mesh(new BoxGeometry(b.width, b.height, 0.02), corkMat);
    cork.position.set(centre[0] + n[0] * 0.05, centre[1], centre[2] + n[2] * 0.05);
    cork.rotation.y = yaw;
    const notesMesh = new Mesh(new BufferGeometry(), new MeshBasicMaterial({ color: '#e8e6e0', toneMapped: false }));
    for (const m of [back, cork, notesMesh]) { m.receiveShadow = false; m.castShadow = false; group.add(m); }
    return { board: b, group, notes: notesMesh, atlas: null, rows: 1, rev: -1 };
}

/** The notes up on a board: the hundred last. */
const upOn = (b: HallBoard) => notes.list.filter((x) => x.board === b.id).slice(-100);

/** What its notes are drawn on, `d` metres off: made, kept or let go of; another one when they take more or fewer rows. */
function holdNotes(v: BoardView, d: number) {
    const rows = d < SHOW && v.rev !== notesRev.v + ticketsRev.v ? rowsFor(upOn(v.board).length) : v.rows;
    if (!heldRows(v, rows, d, SHOW, newAtlas)) return;
    const on = v.atlas;
    v.rev = -1;
    v.notes.material.map = on?.tex ?? null;
    v.notes.material.needsUpdate = true;   // (a shader may have been made for it without a picture: shadersAhead.ts)
    v.notes.visible = !!on;
}

/** Rebuilds a board's notes: one quad per note (slightly twisted), textured from the atlas. */
function fillBoard(v: BoardView) {
    const b = v.board;
    let list = upOn(b);
    // the note being moved is drawn where you aim, on top of the others
    const held = drag.id ? list.find((x) => x.id === drag.id) : undefined;
    if (held) list = [...list.filter((x) => x !== held), { ...held, u: drag.u, v: drag.v }];
    const { g, tex } = v.atlas!;
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    const pos: number[] = [], nor: number[] = [], uv: number[] = [];
    const n = boardNormal(b), h = NOTE_SIZE / 2;
    list.forEach((note, i) => {
        drawNote(g, i, note, wishes.board.notes[note.id]);
        const [u0, v0, u1, v1] = cellUv(i, v.rows);
        const c = boardPoint(b, note.u, note.v, 0.065 + i * 0.0006);
        const cs = Math.cos(note.tilt), sn = Math.sin(note.tilt);
        // corners in the board plane: x along `right`, y up, twisted by tilt
        const corner = (x: number, y: number) => {
            const rx = x * cs - y * sn, ry = x * sn + y * cs;
            return [c[0] + b.right[0] * rx, c[1] + ry, c[2] + b.right[2] * rx];
        };
        const p = [corner(-h, -h), corner(h, -h), corner(h, h), corner(-h, h)];
        const t = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...p[k]!); nor.push(...n); uv.push(...t[k]!); }
    });
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    v.notes.geometry.dispose();
    v.notes.geometry = geo;
    tex.needsUpdate = true;
    v.rev = notesRev.v + ticketsRev.v;
}

function doorGroup(d: HallDoor): { group: Group; view: DoorView } {
    const group = new Group(), leaves: Group[] = [];
    const yaw = Math.atan2(-d.along[2], d.along[0]);
    for (let side = 0; side < 2; side++) {
        const leaf = new Group();
        const w = d.width / 2 + 0.04, f = 0.05;
        const glass = new Mesh(new BoxGeometry(w - f * 2, d.height - f * 2, 0.012), glassMat);
        glass.renderOrder = 2;
        leaf.add(glass);
        for (const [sx, sy, px, py] of [[w, f, 0, (d.height - f) / 2], [w, f * 1.6, 0, -(d.height - f * 1.6) / 2], [f, d.height, -(w - f) / 2, 0], [f, d.height, (w - f) / 2, 0]] as const) {
            const bar = new Mesh(new BoxGeometry(sx, sy, 0.045), aluMat);
            bar.position.set(px, py, 0);
            leaf.add(bar);
        }
        leaf.rotation.y = yaw;
        group.add(leaf);
        leaves.push(leaf);
    }
    return { group, view: { door: d, leaves, open: 0 } };
}

function placeDoor(v: DoorView) {
    const d = v.door, off = d.width / 4 + v.open * (d.width / 2);
    v.leaves.forEach((leaf, i) => {
        const s = i === 0 ? -1 : 1, depth = (i === 0 ? -0.03 : 0.03); // the leaves pass each other
        leaf.position.set(
            d.centre[0] + d.along[0] * s * off - d.along[2] * depth,
            d.centre[1] + d.height / 2,
            d.centre[2] + d.along[2] * s * off + d.along[0] * depth,
        );
    });
}

export const Halls = component((ctx) => {
    const three = useThree();
    const root = new Group();
    root.name = 'halls';
    const boards: BoardView[] = [], doors: DoorView[] = [];
    const seenTiles = new Set<string>();
    const eye = new Vector3(), dir = new Vector3();
    let forced = false, before: 'first' | 'third' = 'third', look = 0, saved: Hall['out'] | null = null;

    const near = () => knownHalls.some((h) => Math.hypot(h.floor[0]![0] - me.position.x, h.floor[0]![1] - me.position.z) < NEAR_POLL);
    const stopWatch = watchNotes(near);

    if (import.meta.env.DEV) (window as unknown as { __halls: unknown }).__halls = { knownHalls, boards, doors, aim, hallUi };

    useTimedFrame('hallar', (_, dt) => {
        // halls of tiles that have loaded since
        for (const id of hallsByTile.keys()) {
            if (seenTiles.has(id) || !tileData.has(id)) continue;
            seenTiles.add(id);
            const tile = tileData.get(id) as GenTile;
            for (const h of hallsOf(tile)) {
                knownHalls.push(h);
                // (over a cellar the grass may grow)
                if (h.ceilingY > sampleGrid(tile.terrain[0], h.floor[0]![0], h.floor[0]![1]) + 1) noGrass.room(h.floor);
                for (const b of h.boards) { const v = boardGroup(b); boards.push(v); root.add(v.group); }
                for (const d of h.doors) { const { group, view } = doorGroup(d); doors.push(view); root.add(group); placeDoor(view); }
            }
        }
        const px = me.position.x, py = me.position.y, pz = me.position.z;

        // inside a hall: first-person, the way you'd see a room; back as you were on the way out
        const inside = knownHalls.find((h) => inHall(h, px, py, pz));
        // (who swims in its pool is seen from behind, as in a lake)
        const eyes = !!inside && !(inside.pool && isSwim(me.anim));
        if (eyes && !forced) { forced = true; before = hud.view; hud.view = 'first'; }
        if (!eyes && forced) { forced = false; if (hud.view === 'first') hud.view = before; }
        // under a hall's floor (a reload, a fall or a jump puts you on the ground beneath it): out by the
        // door, or up onto the floor when the hall names no way in, or when you jumped to this very spot and
        // fell through, because the house wasn't solid yet
        if (!travel.target) {
            const ground = heightAt(px, pz), h = trappedUnder(knownHalls, px, py, pz, ground), o = h && wayOut(h), at = travel.landed;
            const meant = h && ground != null && at && Math.hypot(at.x - px, at.z - pz) < 1 && floorOver([h], px, pz, ground) != null;
            if (o && !meant) teleport(o.x, o.z, o.yaw);
            else if (h && jumpWait() === 0) teleport(px, pz, me.yaw, undefined, undefined, h.floorY);
            // on a table or a machine just after a jump (it became solid under us): down on the floor beside it,
            // or out by the door when nothing near is free (Player.tsx, the jump's landing)
            // once a landing, only while the player has done nothing since and stands on it (not mid-hop)
            const up = !h ? perched(knownHalls, px, py, pz, at, Math.abs(me.velocity.y) < 0.3) : null;
            if (up && at && jumpWait() === 0) { at.still = false; travel.settling = true; teleport(px, pz, me.yaw, undefined, undefined, up.floorY); }
        }
        // (a reload doesn't know how high up one was: not into a cellar's ceiling)
        const out = inside?.out ?? null;
        if (out !== saved) { if (out || savedInstead.at === saved) savedInstead.at = out; saved = out; }
        const hallName = inside?.name ?? '';
        if (hallUi.hall !== hallName) hallUi.hall = hallName;

        // doors part as you come near
        for (const d of doors) {
            const dist = Math.hypot(d.door.centre[0] - px, d.door.centre[2] - pz);
            if (dist > SHOW) { d.leaves[0]!.parent!.visible = false; continue; }
            d.leaves[0]!.parent!.visible = true;
            const want = Math.abs(py - d.door.centre[1]) < 2.5 ? doorWanted(dist) : 0;
            if (d.open !== want) {
                d.open = want > d.open ? Math.min(want, d.open + dt * 1.6) : Math.max(want, d.open - dt * 1.1);
                placeDoor(d);
            }
        }

        // boards: keep their notes current, and see which one (and which note) you look at
        const cam = three.camera!;
        cam.getWorldPosition(eye);
        cam.getWorldDirection(dir);
        let aimed: BoardView | null = null, au = -1, av = -1, by: BoardView | null = null;
        for (const v of boards) {
            const c = boardPoint(v.board, 0.5, 0.5);
            const dist = Math.hypot(c[0] - px, c[2] - pz);
            v.group.visible = dist < SHOW;
            holdNotes(v, dist);
            if (!v.group.visible) continue;
            if (v.rev !== notesRev.v + ticketsRev.v) fillBoard(v);
            const hit = aimAt(v.board, [eye.x, eye.y, eye.z], [dir.x, dir.y, dir.z], 7);
            if (hit) { aimed = v; au = hit.u; av = hit.v; }
            else if (dist < 4.5 && Math.abs(py - c[1]) < 3) by = v;
        }
        // anywhere in a hall you can write on its board (the note goes in a free spot unless you aim)
        aim.board = aimed?.board ?? by?.board ?? inside?.boards[0] ?? null; aim.u = au; aim.v = av;
        const boardId = aim.board?.id ?? '';
        if (hallUi.board !== boardId) hallUi.board = boardId;
        // moving a note: it follows your aim across its own board
        if (hallUi.moving) {
            const held = notes.list.find((n) => n.id === hallUi.moving);
            if (!held) hallUi.moving = '';
            else if (aimed && aimed.board.id === held.board) {
                const q = fitOnBoard(aimed.board, au, av);
                if (Math.abs(q.u - drag.u) + Math.abs(q.v - drag.v) > 0.002) { drag.u = q.u; drag.v = q.v; redraw(); }
            }
            if (hallUi.reading) hallUi.reading = '';
            return;
        }
        // the note under your aim (held a moment, so the card doesn't flicker as you look around)
        const under = aimed ? noteAt(aimed.board, notes.list.filter((n) => n.board === aimed!.board.id), au, av) : null;
        if (under) look = 0.6; else look -= dt;
        const reading = under?.id ?? (look > 0 ? hallUi.reading : '');
        if (hallUi.reading !== reading) hallUi.reading = reading;
    });

    ctx.onUnmounted(() => {
        stopWatch();
        if (forced && hud.view === 'first') hud.view = before;
        root.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose(); });
        for (const b of boards) { b.atlas?.drop(); b.notes.material.dispose(); }
    });
    return () => <primitive object={root} />;
});
