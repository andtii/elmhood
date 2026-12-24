// Shuffleboard (section 51): the long tables the tiles' boards stand at (games.json, kind
// 'shuffleboard', with a `table`), drawn when the player is near; the pucks as the server's card
// says, and each throw played out here by the same simulation the server ran (shuffleSim.ts) on
// the shared clock. X returns after stepping away: the camera stands at my end; a drag on
// the puck moves it across the end, a drag or tap down the table aims, the power bar (or Space)
// pulled and let go slides it. As pool's (pool/Pool.tsx), whose frame, aim line and lamp light it uses.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group, Mesh, MeshStandardMaterial, Plane, Raycaster, Vector2, Vector3, type BufferGeometry, type PerspectiveCamera } from 'three';
import { shufValue, SHUF_HW, SHUF_R, SHUF_START, SHUF_STEP_MS, SHUF_SETTLE_MS, SHUF_ROUND_MS, shufLen, shufPucks, shufStart, shufStep, type Board, type BoardTable, type ShufCard, type ShufRun } from '@elmhood/protocol';
import { hits, holdOf, SHUFFLE } from '../input/games.ts';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { loadedHalls } from '../hall/found.ts';
import { tableHere } from '../hall/tables.ts';
import { roomHides } from '../hall/shown.ts';
import { serverNow } from '../net/clock.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { BOARDS } from '../games/boards.ts';
import { myGame, play } from '../games/state.ts';
import { bedPoints, tableSight } from '../games/sight.ts';
import { toTable, toWorld } from '../pool/frame.ts';
import { AimLine, tableGroup } from '../pool/model.ts';
import { lampLit } from '../pool/Pool.tsx';
import { distGain } from '../pool/sound.ts';
import { buildShuffle, Pucks, SHUF_BED_Y } from './model.ts';
import { canChooseLevel, myShufCard, sendShuf, setLevel, shuf, shufCard, shufNote, shufPress } from './store.ts';
import { shufSounds } from './sound.ts';
import { typingIn } from '../hud/typing.ts';

import { padNav } from '../games/pad.ts';
import { gamepad } from '../input/pad.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { verdict } from './shot.ts';

type View = ReturnType<typeof import('./room.ts').room>;
let view: View | undefined;

function aimBy(change: number) {
    const a = Math.max(-.33, Math.min(.33, Math.atan2(shuf.dx, shuf.dy) + change));
    shuf.dx = Math.sin(a); shuf.dy = Math.cos(a);
}

const NEAR = 45, FAR = 60, REACH = 1.8, METER = 2.6, STEPS_FRAME = 1500;

/** What the last round gave, in words: "2 poäng till Ann", or that nobody scored. */
export function roundWords(c: ShufCard): string {
    const side = c.last[0]! > 0 ? 0 : c.last[1]! > 0 ? 1 : -1;
    if (side < 0) return 'Inga poäng den omgången';
    const who = c.seats.filter((s) => s.side === side).map((s) => (s.id === play.myId ? 'dig' : s.name)).join(' & ');
    const n = c.last[side]!;
    return `${n} poäng till ${who}`;
}

export const SHUF_BOARDS: Board[] = BOARDS.filter((b) => b.kind === 'shuffleboard' && !!b.table);

type Built = {
    board: Board; t: BoardTable; len: number; group: Group; geo: BufferGeometry; bed: Mesh; pucks: Pucks; lines: AimLine;
    key: string; run: ShufRun | null; hit: number; at: number; steps: number;
    /** the last throw's pucks, kept a moment when a round ends (the card's bed is empty then) */
    hold: { side: number; x: number; y: number }[]; holdUntil: number;
};

const live: { built: Built | null; cam: PerspectiveCamera | null; any: Built | null } = { built: null, cam: null, any: null };

function cardFor(b: Board): ShufCard | null {
    const c = shufCard.card;
    if (!c || c.board !== b.id) return null;
    return play.games.some((q) => q.id === c.game) ? c : null;
}

function takePuck() {
    shuf.x = 0; shuf.dx = 0; shuf.dy = 1; shuf.power = 0; shuf.pulling = false;
    shuf.aiming = true; shuf.session = true;
}

const ray = new Raycaster(), ndc = new Vector2(), bedP = new Plane(new Vector3(0, 1, 0), 0), hitP = new Vector3();
function screenToTable(px: number, py: number): [number, number] | null {
    const b = live.built, cam = live.cam;
    if (!b || !cam) return null;
    ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
    if (view) return view.point(ray, ndc, bedP, hitP);
    ray.setFromCamera(ndc, cam);
    bedP.constant = -(b.t.y + SHUF_BED_Y);
    if (!ray.ray.intersectPlane(bedP, hitP)) return null;
    return toTable(b.t, hitP.x, hitP.z);
}

export const shufAct = {
    shoot() {
        const c = myShufCard();
        shuf.pulling = false;
        if (!c || !shuf.aiming || shuf.power < 0.02) { shuf.power = 0; return; }
        shuf.sentV = c.v; shuf.sentAt = performance.now();
        sendShuf({ type: 'shuffle', action: 'throw', x: shuf.x, dx: shuf.dx, dy: shuf.dy, power: shuf.power, level: 0 });
        shufSounds.push(shuf.power);
        shuf.aiming = false; shuf.power = 0;
    },
    leave() { shuf.aiming = false; shuf.session = false; shuf.pulling = false; shuf.power = 0; },
    target(x: number, distance: number) {
        const angle = Math.atan2(x - shuf.x, Math.max(.3, distance));
        aimBy(angle - Math.atan2(shuf.dx, shuf.dy));
    },
    /** a point on the screen: near the puck moves it across the end, farther down the table aims */
    touch(px: number, py: number, moving: 'puck' | 'aim' | null): 'puck' | 'aim' | null {
        const b = live.built, p = screenToTable(px, py);
        if (!b || !p) return moving;
        const y0 = -b.len / 2 + SHUF_START;
        const what = moving ?? (Math.abs(p[1] - y0) < 0.25 ? 'puck' : 'aim');
        if (what === 'puck') shuf.x = Math.max(-SHUF_HW + SHUF_R, Math.min(SHUF_HW - SHUF_R, p[0]));
        else shufAct.target(p[0], p[1] - y0);
        return what;
    },
};

const camAt = new Vector3(), camLook = new Vector3();
let camW = 0;
/** My turn at the table: the camera low behind my end, looking down the table. */
export function shuffleCamera(cam: PerspectiveCamera, dt: number): boolean {
    live.cam = cam;
    if (view) { camW = 0; return false; }
    const b = live.built, c = myShufCard();
    const want = shuf.session && !!b && !!c ? 1 : 0;
    camW += (want - camW) * Math.min(1, dt * 5);
    if (camW < 0.01 || !b) { camW = want ? camW : 0; return false; }
    const t = b.t;
    if (shuf.aiming) {
        // low behind my end, looking down the table
        const [wx, wz] = toWorld(t, shuf.x * 0.5, -b.len / 2 - 0.75), [lx, lz] = toWorld(t, 0, b.len * 0.18);
        camAt.set(wx, t.y + SHUF_BED_Y + 0.5, wz);
        camLook.set(lx, t.y + SHUF_BED_Y, lz);
    } else {
        // watching: over the far end, the scoring zones and the pucks coming in
        const [wx, wz] = toWorld(t, 0, b.len / 2 + 0.7), [lx, lz] = toWorld(t, 0, b.len / 2 - 0.9);
        camAt.set(wx, t.y + Math.min(2.2, SHUF_BED_Y + 1.0), wz);
        camLook.set(lx, t.y + SHUF_BED_Y, lz);
    }
    cam.position.lerp(camAt, camW);
    cam.lookAt(camLook);
    tableSight.now = { eye: cam.position.toArray(), bed: bedPoints(t, 2 * SHUF_HW, b.len, SHUF_BED_Y) };
    return true;
}

export const Shuffle = component((ctx) => {
    const endNav = padNav('.sh-ticket.pl-result', '.pl-again');
    const room = useTableRoom<Built, View>(() => import('./room.ts'), shufNote);
    let entered = -1, trigger = 0, lastSound = 0;
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'shuffleboard';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    lampLit(mat, 0.3);
    const built = new Map<string, Built>();
    // (a Collider reads its args once: the key changes with the floor the table stands on)
    const solids: { id: string; y: number; vertices: Float32Array; indices: Uint32Array }[] = [];
    let meterAt = 0, spaceHeld = false, byPad = false;
    const hit = hits(), aHold = holdOf('A');

    function build(b: Board): Built {
        const t = tableHere(b), len = shufLen(t.length);
        const { geo, bed, solid } = buildShuffle(len, t.length);
        const group = tableGroup(t.x, t.y, t.z, t.yaw);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        lampLit(bed.material as MeshStandardMaterial, 0.3);
        const pucks = new Pucks(), lines = new AimLine();
        lines.group.position.y = SHUF_BED_Y - 0.79;   // AimLine sits at pool's bed height
        group.add(mesh, bed, pucks.mesh, lines.group);
        root.add(group);
        const v = solid.vertices.slice(), c = Math.cos(t.yaw), s = Math.sin(t.yaw);
        for (let i = 0; i < v.length; i += 3) {
            const x = v[i]!, z = v[i + 2]!;
            v[i] = t.x + x * c + z * s; v[i + 1] = v[i + 1]! + t.y; v[i + 2] = t.z - x * s + z * c;
        }
        solids.push({ id: b.id, y: t.y, vertices: v, indices: solid.indices });
        const lamps = [-0.3, 0, 0.3].map((k) => { const [x, z] = toWorld(t, 0, k * len); return { x, z, y: t.y + 2.1, r: 3, k: 0.7 }; });
        addLamps(`shuffle-${b.id}`, lamps);
        st.v++;
        return { board: b, t, len, group, geo, bed, pucks, lines, key: '', run: null, hit: 0, at: 0, steps: 0, hold: [], holdUntil: 0 };
    }

    function drop(id: string, x: Built) {
        root.remove(x.group);
        x.geo.dispose(); x.bed.geometry.dispose();
        const bm = x.bed.material as MeshStandardMaterial;
        bm.map?.dispose(); bm.dispose();
        x.pucks.dispose(); x.lines.dispose();
        removeLamps(`shuffle-${id}`);
        const i = solids.findIndex((s) => s.id === id);
        if (i >= 0) solids.splice(i, 1);
        built.delete(id);
        st.v++;
    }

    const down = (e: KeyboardEvent) => {
        if (!shuf.session) return;
        if (typingIn(e.target)) return;
        e.stopPropagation();
        if (e.code === 'Escape') { e.preventDefault(); shufAct.leave(); return; }
        if (!shuf.aiming) return;
        if (/^Digit[0-4]$/.test(e.code) && canChooseLevel(myShufCard())) {
            if (!e.repeat) setLevel(Number(e.code.slice(-1)));
            return;
        }
        if (e.code === 'Space') { e.preventDefault(); if (!spaceHeld) { spaceHeld = true; meterAt = performance.now(); shuf.pulling = true; } return; }
        const step = e.shiftKey ? 0.005 : 0.02;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); shuf.x = Math.max(-SHUF_HW + SHUF_R, shuf.x - step); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); shuf.x = Math.min(SHUF_HW - SHUF_R, shuf.x + step); }
        if (e.code === 'KeyQ' || e.code === 'KeyE') {
            e.preventDefault();
            aimBy((e.code === 'KeyQ' ? -1 : 1) * (e.shiftKey ? .001 : .006));
        }
    };
    // only Space's own keyup is the game's (as pool's): a key held when the puck was taken is let go in town
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && spaceHeld) { spaceHeld = false; e.stopPropagation(); e.preventDefault(); shufAct.shoot(); } };
    const blur = () => { spaceHeld = false; shuf.pulling = false; shuf.power = 0; };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', blur);

    useTimedFrame('shuffleboard', (_, dt) => {
        const px = me.position.x, pz = me.position.z, now = performance.now(), sNow = serverNow();
        for (const b of SHUF_BOARDS) {
            const t = tableHere(b), d = Math.hypot(t.x - px, t.z - pz), have = built.get(b.id);
            if (!have && d < NEAR) built.set(b.id, build(b));
            // (far off, or its hall's tile has come and its floor isn't where it was written: built anew)
            else if (have && (d > FAR || have.t.y !== t.y)) drop(b.id, have);
        }
        const card = shufCard.card;
        const active = myShufCard();
        const mine = active && myGame()?.phase === 'playing' ? active : (card?.over && shuf.session && myGame()?.id === card.game ? card : null);
        live.built = mine ? built.get(mine.board) ?? null : null;
        if (!mine) { entered = -1; shuf.rolling = false; if (shuf.session) shufAct.leave(); }
        if (mine && !mine.over && entered !== mine.game && live.built) {
            entered = mine.game;
            shuf.sentAt = 0; shuf.sentV = -1; shuf.note = '';
            shuf.session = true;
        }
        view = room(shuf.session ? live.built : null);
        if (shuf.session && mine?.over && !shuf.rolling) {
            const pad = gamepad();
            if (pad) endNav.step(pad, shufAct.leave);
        } else {
            endNav.reset();
            const pad = shuf.session ? gamepad() : null;
            if (pad && hit(pad, SHUFFLE.away)) shufAct.leave();
        }
        if (shuf.aiming && mine?.turn === play.myId) {
            const pad = gamepad(), stick = pad?.axes[0] ?? 0;
            if (pad && hit(pad, SHUFFLE.level) && canChooseLevel(mine)) setLevel((mine.level + 1) % 5);
            const a = aHold.look(pad);
            if (a === 'down' && !spaceHeld) { spaceHeld = byPad = true; meterAt = performance.now(); shuf.pulling = true; }
            else if (a && byPad) { byPad = false; if (a === 'lost') blur(); else { spaceHeld = false; shufAct.shoot(); } }
            if (Math.abs(stick) > .16) aimBy(stick * Math.abs(stick) * dt * .12);
            const shift = Number(!!pad?.buttons[15]?.pressed) - Number(!!pad?.buttons[14]?.pressed);
            if (shift) shuf.x = Math.max(-SHUF_HW + SHUF_R, Math.min(SHUF_HW - SHUF_R, shuf.x + shift * dt * .21));
            const pressure = pad?.buttons[7]?.value ?? 0;
            if (pressure > .05) {
                trigger = Math.max(trigger, pressure);
                shuf.pulling = true; shuf.power = trigger;
            } else if (trigger) {
                trigger = 0;
                if (pad) shufAct.shoot();
                else blur();
            }
        } else { trigger = 0; spaceHeld = byPad = false; aHold.rest(); }
        let prompt: '' | 'aim' = '';
        for (const x of built.values()) {
            x.group.visible = !roomHides(loadedHalls(), x.t.x, x.t.y, x.t.z);
            live.any = x;
            const c = cardFor(x.board), shot = c?.shot ?? null;
            const key = c && shot ? `${c.game}:${shot.at}` : '';
            if (key && key !== x.key) {
                x.key = key;
                x.holdUntil = 0; x.hold = [];
                const late = sNow - shot!.at > shot!.steps * SHUF_STEP_MS + 200;
                x.run = late ? null : shufStart(shufPucks(shot!.from), x.len, shot!.side, shot!.cue);
                // a round's last throw this page didn't see: its points are said at once
                if (late && c!.thrown[0]! + c!.thrown[1]! === 0 && c!.round > 1) shufNote(roundWords(c!), 3.5);
                x.hit = 0; x.at = shot!.at; x.steps = shot!.steps;
            }
            const g = distGain(Math.hypot(px - x.t.x, pz - x.t.z));
            const run = x.run;
            if (run) {
                const want = Math.min(x.steps, Math.floor((sNow - x.at) / SHUF_STEP_MS));
                if (want - run.steps > STEPS_FRAME * 4) x.run = null;
                else {
                    shufStep(run, Math.min(STEPS_FRAME, Math.max(0, want - run.steps)));
                    if (x === live.built && view) {
                        if (now - lastSound > 115) {
                            const puck = run.pucks.at(-1)!;
                            if (puck.on && puck.vy > .02) shufSounds.glide(Math.hypot(puck.vx, puck.vy));
                            lastSound = now;
                        }
                        if (run.hits.length > x.hit) view.impact(run);
                    }
                    while (x.hit < run.hits.length) {
                        const h = run.hits[x.hit++]!;
                        if (g <= 0) continue;
                        if (h.k === 0) shufSounds.clack(h.v, g);
                        else shufSounds.drop(g);
                    }
                    if (run.done || run.steps >= x.steps) {
                        x.run = null;
                        if (x === live.built && view) {
                            x.holdUntil = now + SHUF_SETTLE_MS;
                            shufNote(verdict(run), 2.8);
                            if (run.pucks.some((p, i) => p.on && shufValue(x.len, p.y) === 4 && shufValue(x.len, shot!.from[i]?.y ?? 0) !== 4)) shufSounds.glass();
                        }
                        // the round's last throw: its pucks stay on the bed a moment, where everybody looks
                        if (c && c.thrown[0]! + c.thrown[1]! === 0) {
                            x.hold = run.pucks.filter((p) => p.on).map((p) => ({ side: p.side, x: p.x, y: p.y }));
                            x.holdUntil = now + SHUF_SETTLE_MS + SHUF_ROUND_MS;
                            // and the round's points, now that everybody sees where the pucks lie
                            if (c.round > 1 || c.over) shufNote(roundWords(c), 3.5);
                        }
                    }
                }
            }
            x.pucks.begin();
            const r = x.run;
            if (r) { for (const p of r.pucks) if (p.on) x.pucks.put(p.side, p.x, p.y); }
            else if (c && c.pucks.length === 0 && now < x.holdUntil) for (const p of x.hold) x.pucks.put(p.side, p.x, p.y);
            else if (c) for (const p of c.pucks) x.pucks.put(p.side, p.x, p.y);
            const aiming = shuf.aiming && live.built === x && !!mine;
            const mySide = mine?.seats.find((s) => s.id === play.myId)?.side ?? 0;
            const y0 = -x.len / 2 + SHUF_START;
            if (aiming) {
                x.pucks.put(mySide, shuf.x, y0);
                if (shuf.pulling && spaceHeld) { const ph = ((now - meterAt) / 1000 / METER) % 1; shuf.power = ph < 0.5 ? ph * 2 : 2 - ph * 2; }
                x.lines.set([[shuf.x, y0, shuf.x + shuf.dx * 0.9, y0 + shuf.dy * 0.9]], null);
            } else x.lines.hide();
            x.pucks.end();
            if (x === live.built) {
                shuf.rolling = !!r;
                if (view && c) {
                    const spots = c.pucks.length || now >= x.holdUntil ? c.pucks : x.hold;
                    view.frame(r, spots, aiming, mySide);
                }
            }
            const [tx, tz] = toTable(x.t, px, pz);
            const edge = Math.max(Math.abs(tx) - 0.4, Math.abs(tz) - x.t.length / 2);
            if (mine && mine.board === x.board.id && !mine.over && edge < REACH && !shuf.session) prompt = 'aim';
        }
        if (shuf.prompt !== prompt) shuf.prompt = prompt;
        if (shufPress.pressed) { shufPress.pressed = false; if (prompt === 'aim' && !shuf.session) shuf.session = true; }
        if (shuf.aiming && mine && (mine.over || mine.turn !== play.myId)) { shuf.aiming = false; shuf.pulling = false; shuf.power = 0; }
        const waiting = shuf.sentV === mine?.v && now - shuf.sentAt < 5000;
        const held = !!live.built && now < live.built.holdUntil;
        if (shuf.session && !shuf.aiming && mine && !mine.over && mine.turn === play.myId && !shuf.rolling && !waiting && !held) takePuck();
        shuf.board = mine ? SHUF_BOARDS.find((b) => b.id === mine.board) ?? null : null;
        if (shuf.note && now > shuf.noteUntil) shuf.note = '';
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

export function shuffleProbe() {
    const c = shufCard.card;
    return {
        tables: SHUF_BOARDS.map((b) => b.id),
        card: c ? { game: c.game, board: c.board, turn: c.turn, pucks: c.pucks.length, thrown: c.thrown, round: c.round, score: c.score, over: c.over, winner: c.winner, seats: c.seats.map((s) => ({ id: s.id, name: s.name, side: s.side })) } : null,
        hold: live.any ? live.any.hold.length : 0, running: !!live.any?.run, cardPucks: c ? c.pucks : [], len: live.any ? live.any.len : 0, shot: c?.shot ?? null,
        aiming: shuf.aiming, prompt: shuf.prompt, rolling: shuf.rolling, aim: { x: shuf.x, dx: shuf.dx, dy: shuf.dy, power: shuf.power },
    };
}
