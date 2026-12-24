// Pool (section 49): the tables the tiles' boards stand at (games.json, kind 'pool', with a
// `table`), drawn when the player is near; the balls as the server's card says, and each shot
// played out here by the same simulation the server ran (poolSim.ts), from the same balls, on the
// shared clock, so everybody round the table sees the same shot and the balls come to rest where
// the card says. On my turn by the table: X takes the cue; then the camera is over it, a drag
// turns the aim, the power bar (or Space) pulls the cue back and letting go shoots.
import { padNav } from '../games/pad.ts';
import { hits, holdOf, POOL } from '../input/games.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { gamepad } from '../input/pad.ts';
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Plane, Raycaster, Vector2, Vector3, BackSide, type BufferGeometry, type PerspectiveCamera } from 'three';
import { POOL_BOT, POOL_HEAD_Y, POOL_HL, POOL_HW, POOL_R, POOL_STEP_MS, poolBalls, poolCanPlace, poolGroup, poolHeadSpot, poolRack, poolSpots, poolStart, poolStep, type Board, type BoardTable, type PoolCard, type PoolRun, type PoolSpot } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { loadedHalls } from '../hall/found.ts';
import { tableHere } from '../hall/tables.ts';
import { roomHides } from '../hall/shown.ts';
import { serverNow } from '../net/clock.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { BOARDS } from '../games/boards.ts';
import { play, myGame } from '../games/state.ts';
import { bedPoints, tableSight } from '../games/sight.ts';
import { padSpin, bank, target, aimAt, BED_Y, toTable, toWorld, turn } from './frame.ts';
import { AimLine, BallSet, bulbs, buildTable, cueStick, LAMP_Y, LAMP_Z, tableGroup } from './model.ts';
import { myPoolCard, pool, poolCard, poolNote, poolPress, sendPool } from './store.ts';
import { distGain, poolSounds } from './sound.ts';
import { typingIn } from '../hud/typing.ts';

/** Tables are drawn within this far (m), let go beyond the second. */
const NEAR = 45, FAR = 60;
/** How near the table's edge (m) I must stand to take the cue. */
const REACH = 1.6;
/** Space's meter: up and back in this many seconds. */
const METER = 2.4;
/** The most simulation steps a page plays in one frame (a page that was asleep jumps to the card). */
const STEPS_FRAME = 1600;

/** `?poolroom=1`: a box room round every table (1.5 m clear, a 2.35 m ceiling) to try the cameras indoors. */
const DEV_ROOM = new URLSearchParams(location.search).get('poolroom') === '1';
function devRoom(t: BoardTable): Mesh {
    const w = t.width + 3, l = t.length + 3, h = 2.35;
    const g = new BoxGeometry(w, h, l);
    g.translate(0, h / 2, 0);
    return new Mesh(g, new MeshStandardMaterial({ color: '#8a7a68', side: BackSide, roughness: 0.9 }));
}

/** Every pool table in town. */
export const POOL_BOARDS: Board[] = BOARDS.filter((b) => b.kind === 'pool' && !!b.table);

type Built = {
    board: Board; t: BoardTable; group: Group; geo: BufferGeometry; balls: BallSet; cue: Mesh; lines: AimLine; bulbs: Mesh;
    solid: { vertices: Float32Array; indices: Uint32Array };
    /** the shot being played here (its key `game:at`), its run and the hits passed so far */
    key: string; run: PoolRun | null; hit: number; at: number; steps: number;
};

/** The table I am at or by: the board, and its built view. */
type Room = typeof import('./room.ts');
let view: ReturnType<Room['room']> | undefined;
const live: { built: Built | null; cam: PerspectiveCamera | null } = { built: null, cam: null };

/** The rack a table shows while nobody plays it. */
const IDLE: PoolSpot[] = poolSpots(poolRack(1));

/** Whether the card belongs to this table and its game is still going. */
function cardFor(b: Board): PoolCard | null {
    const c = poolCard.card;
    if (!c || c.board !== b.id) return null;
    const g = play.games.find((q) => q.id === c.game);
    return g ? c : null;
}

/** The cue ball's place on my turn: where I put it (in hand), else where it lies. */
function cueSpot(c: PoolCard): [number, number] {
    if (c.inHand) return [pool.cx, pool.cy];
    const cb = c.balls.find((s) => s.n === 0);
    return cb ? [cb.x, cb.y] : [0, POOL_HEAD_Y];
}

/** The balls on my turn, the cue ball where I hold or put it. */
function ballsNow(c: PoolCard): PoolSpot[] {
    const out = c.balls.filter((s) => s.n !== 0);
    const [x, y] = cueSpot(c);
    out.push({ n: 0, x, y });
    return out;
}

/** Take the cue: aim at the nearest ball I may hit, put the cue ball on the head spot if it is in hand. */
function takeCue(c: PoolCard) {
    if (c.inHand) {
        const [x, y] = poolHeadSpot(poolBalls(c.balls.filter((s) => s.n !== 0)));
        pool.cx = x; pool.cy = y;
    }
    pool.top = true;
    const [cx, cy] = cueSpot(c), mine = c.seats.find((s) => s.id === play.myId)?.group ?? 0;
    const left = c.balls.some((s) => mine > 0 && poolGroup(s.n) === mine);
    let best: PoolSpot | null = null, bd = Infinity;
    for (const s of c.balls) {
        const ok = target(s.n, mine, left);
        const d = Math.hypot(s.x - cx, s.y - cy);
        if (ok && d < bd) { bd = d; best = s; }
    }
    const dx = best ? best.x - cx : 0, dy = best ? best.y - cy : 1, l = Math.hypot(dx, dy) || 1;
    pool.dx = dx / l; pool.dy = dy / l;
    pool.power = 0; pool.side = 0; pool.spin = 0; pool.pulling = false;
    pool.aiming = true;
    pool.session = true;
}

/** What the HUD and the keys do while aiming. */
export const poolAct = {
    /** turn the aim by `a` radians */
    rotate(a: number) { [pool.dx, pool.dy] = turn(pool.dx, pool.dy, a); const l = Math.hypot(pool.dx, pool.dy) || 1; pool.dx /= l; pool.dy /= l; },
    /** shoot with the power pulled (nothing when it is hardly pulled) */
    shoot() {
        const c = myPoolCard();
        pool.pulling = false;
        if (!c || !pool.aiming || pool.power < 0.02) { pool.power = 0; return; }
        if (c.inHand && !poolCanPlace(poolBalls(c.balls.filter((s) => s.n !== 0)), pool.cx, pool.cy, c.kitchen)) {
            poolNote(c.kitchen ? 'Lägg den vita bakom linjen, fritt från bollarna' : 'Lägg den vita fritt från bollarna');
            pool.power = 0;
            return;
        }
        pool.sentV = c.v; pool.sentAt = performance.now();
        sendPool({ type: 'pool', action: 'shot', dx: pool.dx, dy: pool.dy, power: pool.power, side: pool.side, spin: pool.spin, cx: pool.cx, cy: pool.cy, level: 0 });
        poolSounds.cue(pool.power);
        pool.aiming = false;
        pool.power = 0;
    },
    /** put the cue down */
    leave() { pool.aiming = false; pool.session = false; pool.pulling = false; pool.power = 0; },
    /** the cue ball in hand to where a point on the screen meets the bed (px, py: CSS pixels) */
    place(px: number, py: number) {
        const p = screenToTable(px, py), c = myPoolCard();
        if (!p || !c || !c.inHand) return;
        poolAct.put(p[0], p[1], c);
    },
    nudge(right: number, up: number, step: number, c: PoolCard) {
        const portrait = innerHeight > innerWidth;
        poolAct.put(pool.cx - (portrait ? right : up) * step, pool.cy + (portrait ? up : -right) * step, c);
    },
    put(px: number, py: number, c: PoolCard) {
        const x = Math.max(-POOL_HW + POOL_R, Math.min(POOL_HW - POOL_R, px));
        const y = Math.max(-POOL_HL + POOL_R, Math.min(c.kitchen ? POOL_HEAD_Y : POOL_HL - POOL_R, py));
        pool.cx = x; pool.cy = y;
    },
    /** aim at a point on the screen (a tap on the bed in the top view) */
    aimAt(px: number, py: number) {
        const p = screenToTable(px, py), c = myPoolCard();
        if (!p || !c) return;
        const [cx, cy] = cueSpot(c), dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy);
        if (l > 0.01) { pool.dx = dx / l; pool.dy = dy / l; }
    },
    /** whether a point on the screen is on the cue ball (to drag it when in hand) */
    onCue(px: number, py: number) {
        const p = screenToTable(px, py), c = myPoolCard();
        if (!p || !c) return false;
        const [cx, cy] = cueSpot(c);
        return Math.hypot(p[0] - cx, p[1] - cy) < POOL_R * 3;
    },
};

const ray = new Raycaster(), ndc = new Vector2(), bed = new Plane(new Vector3(0, 1, 0), 0), hitP = new Vector3();
/** A point on the screen (CSS pixels) where it meets my table's bed, in the table's frame. */
function screenToTable(px: number, py: number): [number, number] | null {
    const b = live.built, cam = live.cam;
    if (!b || !cam) return null;
    ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
    if (view) return view.point(ray, ndc, bed, hitP);
    ray.setFromCamera(ndc, cam);
    bed.constant = -(b.t.y + BED_Y);
    if (!ray.ray.intersectPlane(bed, hitP)) return null;
    return toTable(b.t, hitP.x, hitP.z);
}

const camAt = new Vector3(), camLook = new Vector3();
let camW = 0;
/** Every camera at a table stays under this height over the floor (the rooms' ceilings are 2.35 m
 *  and up) and within this far of the table's middle along and across it (the rooms leave 1.5 m). */
const CAM_TOP = 2.25, CAM_OUT_L = POOL_HL + 0.12 + 1.2, CAM_OUT_W = POOL_HW + 0.12 + 1.2;

/** A point on the table (x, y) as the camera may stand there: inside the room round it. */
function camSpot(t: BoardTable, x: number, y: number, h: number) {
    const cx = Math.max(-CAM_OUT_W, Math.min(CAM_OUT_W, x)), cy = Math.max(-CAM_OUT_L, Math.min(CAM_OUT_L, y));
    const [wx, wz] = toWorld(t, cx, cy);
    camAt.set(wx, t.y + Math.min(CAM_TOP, BED_Y + h), wz);
}

/** While I play at a table (from taking the cue until my turn is over) the camera is the table's:
 *  over the cue, above the bed, or watching the balls from behind the head rail. Called after the
 *  player's camera is placed. Whether it took the camera (the player's figure is then hidden). */
export function poolCamera(cam: PerspectiveCamera, dt: number, townFov: number): boolean {
    live.cam = cam;
    const b = live.built, c = myPoolCard();
    // Leave the walking camera alone while the dedicated room owns the render pass.
    // These in-world shots also serve as a fallback if the chunk is unavailable.
    const want = !view && pool.session && !!b && !!c ? 1 : 0;
    camW += (want - camW) * Math.min(1, dt * 5);
    if (view || camW < 0.01 || !b || !c) { camW = want ? camW : 0; return false; }
    const top = want > 0 && pool.aiming && pool.top;
    // the top view looks wider (it is low, under the ceiling): back to the player's own after
    const fov = top ? (innerHeight > innerWidth ? 96 : 62) : townFov;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 8); if (Math.abs(cam.fov - fov) < 0.05) cam.fov = fov; cam.updateProjectionMatrix(); }
    const t = b.t, [cx, cy] = cueSpot(c);
    // nobody in the way of it (games/sight.ts)
    const see = () => { tableSight.now = { eye: cam.position.toArray(), bed: bedPoints(t, 2 * POOL_HW, 2 * POOL_HL, BED_Y) }; };
    if (!pool.aiming) {
        // watching: low over the head rail, the whole table in view
        camSpot(t, 0, -POOL_HL - 0.75, 1.05);
        const [lx, lz] = toWorld(t, 0, 0.15);
        camLook.set(lx, t.y + BED_Y, lz);
        cam.position.lerp(camAt, camW);
        cam.lookAt(camLook);
        see();
        return true;
    }
    if (top) {
        // straight down over the middle: in portrait the head at the bottom, lying down along the screen
        const portrait = innerHeight > innerWidth;
        const [wx, wz] = toWorld(t, 0, 0), [ux, uz] = portrait ? toWorld(t, 0, 1) : toWorld(t, -1, 0);
        camSpot(t, 0, 0, 1.4);
        camLook.set(wx, t.y + BED_Y, wz);
        cam.position.lerp(camAt, camW);
        cam.up.set(ux - wx, 0, uz - wz).normalize();
        cam.lookAt(camLook);
        cam.up.set(0, 1, 0);
        see();
        return true;
    }
    // low behind the cue ball, looking along the aim
    camSpot(t, cx - pool.dx * 0.85, cy - pool.dy * 0.85, 0.42);
    const [lx, lz] = toWorld(t, cx + pool.dx * 0.5, cy + pool.dy * 0.5);
    camLook.set(lx, t.y + BED_Y, lz);
    cam.position.lerp(camAt, camW);
    cam.lookAt(camLook);
    see();
    return true;
}

/** The lamps over the table light it day and night, in a dark room too: part of its own colour is
 *  added as light (a material of its own: its shader says so in its key). */
export function lampLit(m: MeshStandardMaterial, k: number) {
    m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * ${k.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => `pool-lamp-lit-${k}`;
}

export const Pool = component((ctx) => {
    const room = useTableRoom<Built, ReturnType<Room['room']>>(() => import('./room.ts'), poolNote);
    let entered = -1, players = 0, trigger = false;
    const hit = hits(), aHold = holdOf('A'), endNav = padNav('.pl-result', '.pl-again');
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'pool';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    lampLit(mat, 0.35);
    const built = new Map<string, Built>();
    // (a Collider reads its args once: the key changes with the floor the table stands on)
    const solids: { id: string; y: number; vertices: Float32Array; indices: Uint32Array }[] = [];
    let guideCard: PoolCard | null = null, guideX = 0, guideY = 0;
    let meterAt = 0, spaceHeld = false, byPad = false, lastTurn = '';

    function build(b: Board): Built {
        const t = tableHere(b);
        const { geo, lamps, solid } = buildTable({ length: t.length, width: t.width, cloth: t.cloth ?? '#1f6b45' });
        const group = tableGroup(t.x, t.y, t.z, t.yaw);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        const balls = new BallSet(lampLit), cue = cueStick(), lines = new AimLine(), bl = bulbs(), lampMesh = new Mesh(lamps, mat);
        cue.visible = false;
        lampMesh.castShadow = false;
        bl.add(lampMesh);
        group.add(mesh, balls.mesh, cue, lines.group, bl);
        if (DEV_ROOM) group.add(devRoom(t));
        root.add(group);
        // the solid in town: turned and placed as the group is
        const v = solid.vertices.slice(), c = Math.cos(t.yaw), s = Math.sin(t.yaw);
        for (let i = 0; i < v.length; i += 3) {
            const x = v[i]!, z = v[i + 2]!;
            v[i] = t.x + x * c + z * s; v[i + 1] = v[i + 1]! + t.y; v[i + 2] = t.z - x * s + z * c;
        }
        solids.push({ id: b.id, y: t.y, vertices: v, indices: solid.indices });
        addLamps(`pool-${b.id}`, LAMP_Z.map((z) => { const [x, wz] = toWorld(t, 0, z); return { x, z: wz, y: t.y + LAMP_Y + 0.1, r: 3.2, k: 0.9 }; }));
        st.v++;
        return { board: b, t, group, geo, balls, cue, lines, bulbs: bl, solid, key: '', run: null, hit: 0, at: 0, steps: 0 };
    }

    function drop(id: string, x: Built) {
        root.remove(x.group);
        x.geo.dispose(); x.balls.dispose();
        (x.cue.material as MeshStandardMaterial).dispose(); x.cue.geometry.dispose();
        x.lines.dispose(); x.bulbs.geometry.dispose(); (x.bulbs.children[0] as Mesh | undefined)?.geometry.dispose();
        removeLamps(`pool-${id}`);
        const i = solids.findIndex((s) => s.id === id);
        if (i >= 0) solids.splice(i, 1);
        built.delete(id);
        st.v++;
    }

    // keys while aiming: the game's alone (caught before the town's), Esc puts the cue down
    const down = (e: KeyboardEvent) => {
        if (!pool.session) return;
        if (typingIn(e.target)) return;
        e.stopPropagation();
        if (e.code === 'Escape') { e.preventDefault(); poolAct.leave(); return; }
        if (!pool.aiming) return;
        if (e.code === 'Space') { e.preventDefault(); if (!spaceHeld) { spaceHeld = true; meterAt = performance.now(); pool.pulling = true; } return; }
        if (e.altKey && pool.top && e.code.startsWith('Arrow')) {
            const c = myPoolCard();
            if (c?.inHand) {
                e.preventDefault();
                const right = Number(e.code === 'ArrowRight') - Number(e.code === 'ArrowLeft');
                const up = Number(e.code === 'ArrowUp') - Number(e.code === 'ArrowDown');
                poolAct.nudge(right, up, e.shiftKey ? .005 : .025, c);
                return;
            }
        }
        if (e.code === 'KeyV') { pool.top = !pool.top; return; }
        const fine = e.shiftKey ? 0.2 : 1;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); poolAct.rotate(0.02 * fine); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); poolAct.rotate(-0.02 * fine); }
        if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); pool.spin = Math.min(1, pool.spin + 0.25); }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); pool.spin = Math.max(-1, pool.spin - 0.25); }
        if (e.code === 'KeyQ') pool.side = Math.max(-1, pool.side - 0.25);
        if (e.code === 'KeyE') pool.side = Math.min(1, pool.side + 0.25);
    };
    // only Space's own keyup is the game's (the meter took its keydown): every other keyup goes on to
    // the town, so a key held when the cue was taken (W, Shift) is let go there too
    const up = (e: KeyboardEvent) => {
        if (e.code === 'Space' && spaceHeld) { spaceHeld = false; e.stopPropagation(); e.preventDefault(); poolAct.shoot(); }
    };
    // a Space let go in another window never comes back: the meter stops, nothing is shot
    const blur = () => { trigger = false; spaceHeld = false; pool.pulling = false; pool.power = 0; };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', blur);

    useTimedFrame('pool', (_, dt) => {
        const px = me.position.x, pz = me.position.z, now = performance.now();
        // build the near tables, let the far ones go
        for (const b of POOL_BOARDS) {
            const t = tableHere(b), d = Math.hypot(t.x - px, t.z - pz), have = built.get(b.id);
            if (!have && d < NEAR) built.set(b.id, build(b));
            else if (have && d > FAR) drop(b.id, have);
            else if (have && have.t.y !== t.y) {
                // A late hall floor must not leave a frame with no table. That
                // would put the cue down while the player is already aiming.
                drop(b.id, have);
                built.set(b.id, build(b));
            }
        }
        const card = poolCard.card;
        // The server can already know who won while the last ball is rolling.
        const mine = myPoolCard() ?? (pool.session && card?.over && myGame()?.id === card.game ? card : null);
        live.built = mine ? built.get(mine.board) ?? null : null;
        if (mine && !mine.over && live.built && entered !== mine.game) {
            entered = mine.game;
            pool.session = true;
            pool.top = true;
        }
        // A friend joining practice racks a new game under the same id.
        const humans = mine ? mine.seats.length - Number(mine.seats.some(s => s.id === POOL_BOT)) : 0;
        if (humans > players && players && mine?.kitchen && pool.aiming) takeCue(mine);
        players = humans;
        if (!mine && entered !== -1) { entered = -1; pool.rolling = false; }
        const shown = pool.session ? live.built : null;
        view = room(shown);
        const held = pool.session ? gamepad() : null;
        if (held && mine?.over && !pool.rolling) endNav.step(held, () => document.querySelector<HTMLButtonElement>('.pl-result .pl-end button:last-child')?.click());
        else if (held && hit(held, POOL.away)) poolAct.leave();
        if (pool.aiming && mine && mine.turn === play.myId) {
            const pad = held, a = aHold.look(pad);
            if (a === 'down' && !spaceHeld) { spaceHeld = byPad = true; meterAt = performance.now(); pool.pulling = true; }
            else if (a && byPad) { byPad = false; if (a === 'lost') blur(); else { spaceHeld = false; poolAct.shoot(); } }
            const x = pad?.axes[0] ?? 0;
            if (Math.abs(x) > .12) poolAct.rotate(-x * Math.abs(x) * dt * 2);
            const sx = pad?.axes[2] ?? 0, sy = pad?.axes[3] ?? 0;
            if (Math.hypot(sx, sy) > .15) [pool.side, pool.spin] = padSpin(sx, sy, 1);
            if (pad && hit(pad, POOL.top)) pool.top = !pool.top;
            if (mine.inHand && pool.top && pad) {
                const right = Number(!!pad.buttons[15]?.pressed) - Number(!!pad.buttons[14]?.pressed);
                const up = Number(!!pad.buttons[12]?.pressed) - Number(!!pad.buttons[13]?.pressed);
                if (right || up) poolAct.nudge(right, up, dt * .38, mine);
            }
            const power = pad?.buttons[7]?.value ?? 0;
            if (power > .04 && !spaceHeld) {
                trigger = pool.pulling = true;
                pool.power = Math.max(pool.power, power);
            } else if (trigger) {
                trigger = false;
                if (pad) poolAct.shoot();
                else blur();
            }
        } else { trigger = false; aHold.rest(); if (byPad) { byPad = false; blur(); } }
        let prompt: '' | 'aim' = '';
        const sNow = serverNow();
        for (const x of built.values()) {
            x.group.visible = !roomHides(loadedHalls(), x.t.x, x.t.y, x.t.z);
            const c = cardFor(x.board);
            const shot = c?.shot ?? null;
            // a new shot: play it from its balls on the shared clock
            const key = c && shot ? `${c.game}:${shot.at}` : '';
            if (key && key !== x.key) {
                x.key = key;
                const late = sNow - shot!.at > shot!.steps * POOL_STEP_MS + 200;
                x.run = late ? null : poolStart(poolBalls(shot!.from), shot!.cue);
                x.hit = 0; x.at = shot!.at; x.steps = shot!.steps;
            }
            const [tx, tz] = toTable(x.t, px, pz), dist = Math.hypot(px - x.t.x, pz - x.t.z), g = distGain(dist);
            const run = x.run;
            if (run) {
                const want = Math.min(x.steps, Math.floor((sNow - x.at) / POOL_STEP_MS));
                if (want - run.steps > STEPS_FRAME * 4) { x.run = null; }
                else {
                    poolStep(run, Math.min(STEPS_FRAME, Math.max(0, want - run.steps)));
                    while (x.hit < run.hits.length) {
                        const h = run.hits[x.hit++]!;
                        if (x === shown) view?.hit(h);
                        if (h.k === 0) poolSounds.ball(h.v, g); else if (h.k === 1) poolSounds.rail(h.v, g); else poolSounds.pocket(g);
                    }
                    if (run.done || run.steps >= x.steps) x.run = null;
                }
            }
            const r = x.run;
            const aiming = pool.aiming && live.built === x && !!mine;
            const spots = r ? r.balls.filter(b => b.hole < 0) : c ? (aiming ? ballsNow(c) : c.balls) : IDLE;
            for (const s of spots) x.balls.set(s.n, s.x, s.y);
            const moved = x.balls.commit();
            // my turn, by this table, nothing rolling: X takes the cue
            const rolling = !!r;
            const myTurn = !!mine && !mine.over && mine.board === x.board.id && mine.turn === play.myId;
            const edge = Math.max(Math.abs(tx) - POOL_HW - 0.2, Math.abs(tz) - POOL_HL - 0.2);
            if (myTurn && !rolling && edge < REACH && !pool.aiming) prompt = 'aim';
            if (x === live.built) pool.rolling = rolling;
            // the cue and the aim line, only on my page while I aim
            x.cue.visible = aiming;
            // the lamps step aside from my own views from above
            x.bulbs.visible = !(live.built === x && pool.session);
            if (aiming) {
                const [cx, cy] = cueSpot(mine!);
                const p = pool.pulling && spaceHeld ? (((now - meterAt) / 1000 / METER) % 1) : -1;
                if (p >= 0) pool.power = p < 0.5 ? p * 2 : 2 - p * 2;
                const back = 0.02 + pool.power * 0.22;
                x.cue.position.set(cx - pool.dx * (back + POOL_R) + pool.side * pool.dy * 0.012, BED_Y + POOL_R + pool.spin * 0.012 + 0.004, cy - pool.dy * (back + POOL_R) - pool.side * pool.dx * 0.012);
                x.cue.rotation.set(0, Math.atan2(-pool.dx, -pool.dy), 0);
                x.cue.rotateX(-0.06);
                if (moved || guideCard !== mine || guideX !== pool.dx || guideY !== pool.dy) {
                    guideCard = mine; guideX = pool.dx; guideY = pool.dy;
                    const a = aimAt(spots, cx, cy, pool.dx, pool.dy);
                    const segs: number[][] = [[cx, cy, a.gx, a.gy]];
                    const bounce = bank(a, pool.dx, pool.dy);
                    if (bounce) segs.push(bounce);
                    const group = mine!.seats.find(s => s.id === play.myId)?.group ?? 0;
                    const legal = target(a.hit, group, mine!.balls.some(b => poolGroup(b.n) === group));
                    pool.contact = a.hit < 0 ? (bounce ? 'Vall' : 'Mot hålet') : legal ? 'Boll ' + a.hit : 'Fel boll · ' + a.hit;
                    if (a.hit >= 0) {
                        segs.push([a.gx + a.ox * 2 * POOL_R, a.gy + a.oy * 2 * POOL_R, a.gx + a.ox * 0.35, a.gy + a.oy * 0.35]);
                        segs.push([a.gx, a.gy, a.gx + a.tx * 0.18, a.gy + a.ty * 0.18]);
                    }
                    x.lines.set(segs, a.hit >= 0 ? [a.gx, a.gy] : null);
                }
            } else {
                if (x === live.built) guideCard = null;
                x.lines.hide();
            }
            if (view && x === shown && mine) {
                const [cx, cy] = cueSpot(mine);
                view.frame(dt, spots, cx, cy, moved);
            }
        }
        if (pool.prompt !== prompt) pool.prompt = prompt;
        if (poolPress.pressed) {
            poolPress.pressed = false;
            if (prompt === 'aim' && mine && !pool.aiming) takeCue(mine);
        }
        // Stay at the table for the other player's visit too.
        if (pool.session && (!mine || !live.built)) poolAct.leave();
        if (pool.aiming && mine && (mine.over || mine.turn !== play.myId)) { pool.aiming = false; blur(); }
        // back at it by itself when the turn comes back and the balls lie still
        const waiting = pool.sentV === mine?.v && now - pool.sentAt < 5000;
        if (pool.session && !pool.aiming && mine && !mine.over && mine.turn === play.myId && !pool.rolling && !waiting) takeCue(mine);
        // a word when the turn changes
        const turnKey = mine ? `${mine.game}:${mine.turn}:${mine.v}` : '';
        if (mine && turnKey !== lastTurn) {
            lastTurn = turnKey;
            if (mine.foul && mine.shot) poolNote(`Foul: ${mine.foul}`);
        }
        pool.board = mine ? POOL_BOARDS.find((b) => b.id === mine.board) ?? null : null;
        if (pool.note && now > pool.noteUntil) pool.note = '';

    });

    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', down, true);
        window.removeEventListener('keyup', up, true);
        window.removeEventListener('blur', blur);
        for (const [id, x] of built) drop(id, x);
        view = room(null);
        mat.dispose();
        live.built = null;
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && solids.map((c) => <Collider key={`${c.id} ${c.y}`} shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});

/** For checks (`__elmhood.pool()`): the tables drawn, my card, the aim. */
export function poolProbe() {
    const c = poolCard.card;
    return {
        tables: POOL_BOARDS.map((b) => b.id),
        card: c ? { game: c.game, board: c.board, turn: c.turn, balls: c.balls.length, inHand: c.inHand, foul: c.foul, over: c.over, winner: c.winner, seats: c.seats.map((s) => ({ id: s.id, name: s.name, group: s.group })) } : null,
        aiming: pool.aiming, prompt: pool.prompt, rolling: pool.rolling,
        aim: { dx: pool.dx, dy: pool.dy, power: pool.power, cx: pool.cx, cy: pool.cy },
    };
}
