// Bowling (section 59): the lanes the tiles' boards stand at (games.json, kind 'bowling', with a
// `table` and its `rack`), drawn when the player is near; the pins as the server's card says, and
// each ball played out here by the same simulation the server ran (bowlingSim.ts) on the shared
// clock. One picks a ball at the rack (its weight and colour), walks to the lane and on one's turn
// X takes the ball: the camera stands on the approach; a drag on the ball moves it across, a drag
// on the lane says where it should meet the pins (the curve shows its way, the spin bends it), and
// the power bar (or Space) held and let go rolls it, the camera after it. As shuffleboard's.
import { BUTTON } from '../input/buttons.ts';
import { BOWLING, hits, holdOf } from '../input/games.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { gamepad } from '../input/pad.ts';
import { padNav } from '../games/pad.ts';
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry, type PerspectiveCamera } from 'three';
import { BOWL_HEAD, BOWL_HW, BOWL_R, BOWL_STEP_MS, BOWL_X_MOST, bowlAim, bowlPath, bowlPinsFrom, bowlStart, bowlStep, pinX, pinY, type Board, type BoardTable, type BowlCard, type BowlCue, type BowlRun } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { loadedHalls } from '../hall/found.ts';
import { tableHere } from '../hall/tables.ts';
import { roomHides } from '../hall/shown.ts';
import { serverNow } from '../net/clock.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { bedPoints, tableSight } from '../games/sight.ts';
import { toTable, toWorld } from '../pool/frame.ts';
import { AimLine, tableGroup } from '../pool/model.ts';
import { distGain } from '../pool/sound.ts';
import { typingIn } from '../hud/typing.ts';
import { Ball, buildBumpers, buildLane, foulZ, LANE_Y, Pins, Screen, LAMPLIGHT } from './model.ts';
import { BOWL_HOLD_MS, bowl, bowlCard, bowlNote, bowlPress, myBowlCard, sendBowl } from './store.ts';
import { bowlSounds, murmur, rumble } from './sound.ts';
import { load, save } from '../storage.ts';

const NEAR = 45, FAR = 60, RACK_REACH = 2.2, METER = 2, STEPS_FRAME = 1500, BIG_MS = 1050;
/** The power the aim's curve is drawn for (hook depends on distance, not speed). */
const AIM_POWER = 0.6;

export const BOWL_BOARDS: Board[] = BOARDS.filter((b) => b.kind === 'bowling' && !!b.table);
/** A lane's number in its hall: its place among the hall's lanes, from the left as one bowls (the
 *  lane's +x, as its frame turns: pool/frame.ts). */
export const laneNo = (b: Board) => {
    const same = BOWL_BOARDS.filter((x) => x.table?.hall === b.table?.hall);
    const t = b.table!, c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    const across = (x: Board) => (x.table!.x - t.x) * c - (x.table!.z - t.z) * s;
    return same.map(across).filter((a) => a > 0.01).length + 1;
};

export type Built = {
    board: Board; t: BoardTable; n: number; group: Group; geo: BufferGeometry; bed: Mesh; bumpers: Mesh; pins: Pins; ball: Ball; screen: Screen; lines: AimLine;
    key: string; run: BowlRun | null; hit: number; at: number; steps: number; lb: number;
    /** the last ball's pins, kept a moment after it (the card has the next rack already) */
    hold: { x: number; y: number; tip: number; fx: number; fy: number; on: boolean }[]; holdUntil: number;
    /** the last ball's mark, said when its pins have fallen */
    said: string;
    /** until when the screen says the mark big */
    bigUntil: number;
};

const live: { built: Built | null; any: Built | null } = { built: null, any: null };

// the ball I picked is remembered on this device
{
    const w = Number(load('elmhood:bowl-ball') ?? 0);
    if (w >= 6 && w <= 16) bowl.weight = w;
    bowl.bumpers = load('elmhood:bowl-bumpers') === '1';
}
export function pickBall(lb: number) {
    bowl.weight = lb; bowl.picking = false;
    save('elmhood:bowl-ball', String(lb));
}
export function setBumpers(on: boolean) { bowl.bumpers = on; save('elmhood:bowl-bumpers', on ? '1' : '0'); }

function cardFor(b: Board): BowlCard | null {
    const c = bowlCard.card;
    if (!c || c.board !== b.id) return null;
    return play.games.some((q) => q.id === c.game) ? c : null;
}

function takeBall() {
    if (!bowl.weight) bowl.weight = 12;
    bowl.power = 0; bowl.pulling = false;
    bowl.aiming = true; bowl.session = true;
}

/** The cue as it is aimed now, with a power. */
function cueNow(power: number): BowlCue {
    const base: BowlCue = { x: bowl.x, dx: 0, dy: 1, power, spin: bowl.spin, weight: bowl.weight || 12, bumpers: bowl.bumpers ? 1 : 0 };
    base.dx = bowlAim(base, bowl.aimX, BOWL_HEAD);
    return base;
}

export const bowlAct = {
    roll() {
        const c = myBowlCard();
        bowl.pulling = false;
        if (!c || !bowl.aiming || bowl.power < 0.03) { bowl.power = 0; return; }
        const cue = cueNow(bowl.power);
        bowl.sentV = c.v; bowl.sentAt = performance.now();
        sendBowl({ type: 'bowling', action: 'throw', x: cue.x, dx: cue.dx, dy: cue.dy, power: cue.power, spin: cue.spin, weight: cue.weight, bumpers: cue.bumpers, level: 0 });
        bowlSounds.release();
        bowl.aiming = false; bowl.power = 0;
    },
    leave() { bowl.aiming = false; bowl.session = false; bowl.pulling = false; bowl.power = 0; bowl.picking = false; },
    spin(s: number) { bowl.spin = Math.max(-1, Math.min(1, Math.round(s * 4) / 4)); },
};

// The simulation's x grows to the bowler's right (pin 10); the lane's frame's to the left: every
// x between the two changes sign.
const reduced = typeof matchMedia === 'undefined' ? { matches: false } : matchMedia('(prefers-reduced-motion: reduce)');
const camAt = new Vector3(), camLook = new Vector3(), camPos = new Vector3();
let camW = 0, camHeld = false;
/** My turn at the lane: the camera low behind the ball, then after it down the lane. */
export function bowlingCamera(cam: PerspectiveCamera, dt: number): boolean {

    const b = live.built, c = myBowlCard();
    const want = bowl.session && !!b && !!c ? 1 : 0;
    camW += (want - camW) * Math.min(1, dt * 5);
    if (camW < 0.01 || !b) { camW = want ? camW : 0; camHeld = false; return false; }
    const t = b.t, f = foulZ(t.length), y0 = t.y + LANE_Y;
    const run = b.run, now = performance.now();
    const follow = !reduced.matches;
    if (follow && run && !run.ball.gone) {
        // after the ball, until it nears the pins
        const by = Math.min(run.ball.y, BOWL_HEAD - 3.2);
        const [wx, wz] = toWorld(t, -run.ball.x * 0.3, f + by - 2.4), [lx, lz] = toWorld(t, 0, f + Math.max(by + 5, BOWL_HEAD - 1));
        camAt.set(wx, y0 + 0.95, wz); camLook.set(lx, y0 + 0.1, lz);
    } else if (follow && (run || now < b.holdUntil)) {
        // the pins falling, seen from near
        const [wx, wz] = toWorld(t, 0, f + BOWL_HEAD - 3.4), [lx, lz] = toWorld(t, 0, f + BOWL_HEAD + 0.4);
        camAt.set(wx, y0 + 0.8, wz); camLook.set(lx, y0 + 0.15, lz);
    } else {
        // the ball in hand: behind it on the approach, the lane ahead
        const [wx, wz] = toWorld(t, -bowl.x * 0.6, f - 3.2), [lx, lz] = toWorld(t, 0, f + 10);
        camAt.set(wx, y0 + 1.45, wz); camLook.set(lx, y0, lz);
    }
    // its own place, eased from frame to frame (the player's camera is set anew every frame before this)
    if (!camHeld) { camPos.copy(camAt); camHeld = true; } else camPos.lerp(camAt, Math.min(1, dt * (run ? 6 : 3.5)));
    cam.position.lerp(camPos, camW);
    cam.lookAt(camLook);
    tableSight.now = { eye: cam.position.toArray(), bed: bedPoints(t, 2 * BOWL_HW, t.length, LANE_Y) };
    return true;
}

/** What a mark is said as on the screen and in the HUD. */
export const markWord = (m: string) => (m === 'strike' ? 'STRIKE!' : m === 'spare' ? 'SPARE!' : m === 'split' ? 'Split' : m === 'gutter' ? 'Ränna' : '');

export const Bowling = component((ctx) => {
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'bowling';
    // (the lanes lie indoors, under lamps that are always on: the sky's light, grey by day, has no part in them)
    const mat = new MeshBasicMaterial({ vertexColors: true, color: LAMPLIGHT, toneMapped: false });
    const bumpMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
    const built = new Map<string, Built>();
    const solids: { id: string; y: number; vertices: Float32Array; indices: Uint32Array }[] = [];
    const room = useTableRoom<Built, ReturnType<typeof import('./room.ts').room>>(() => import('./room.ts'), bowlNote);
    const mode = padNav('.bw-mode', '.on');
    const nav = padNav('.bw-score', '.pl-again');
    const picker = padNav('.bw-pick', '.on');
    let entered = -1, trigger = false;
    let meterAt = 0, spaceHeld = false, byPad = false;
    const hit = hits(), aHold = holdOf('A');

    function build(b: Board): Built {
        const t = tableHere(b), n = laneNo(b);
        const { geo, bed, solid } = buildLane(t.length, n);
        const group = tableGroup(t.x, t.y, t.z, t.yaw);
        const mesh = new Mesh(geo, mat);
        const bumpers = new Mesh(buildBumpers(t.length), bumpMat);
        bumpers.visible = false;
        const pins = new Pins(), ball = new Ball(), screen = new Screen(t.length), lines = new AimLine(7);
        lines.group.position.y = LANE_Y + 0.002 - 0.79;   // AimLine sits at pool's bed height
        group.add(mesh, bed, bumpers, pins.mesh, ball.mesh, screen.mesh, lines.group);
        root.add(group);
        const v = solid.vertices.slice(), c = Math.cos(t.yaw), s = Math.sin(t.yaw);
        for (let i = 0; i < v.length; i += 3) {
            const x = v[i]!, z = v[i + 2]!;
            v[i] = t.x + x * c + z * s; v[i + 1] = v[i + 1]! + t.y; v[i + 2] = t.z - x * s + z * c;
        }
        solids.push({ id: b.id, y: t.y, vertices: v, indices: solid.indices });
        const f = foulZ(t.length);
        const lamps = [2, 9, 16].map((k) => { const [x, z] = toWorld(t, 0, f + k); return { x, z, y: t.y + 2.8, r: 3.5, k: 0.6 }; });
        addLamps(`bowling-${b.id}`, lamps);
        st.v++;
        return { board: b, t, n, group, geo, bed, bumpers, pins, ball, screen, lines, key: '', run: null, hit: 0, at: 0, steps: 0, lb: 12, hold: [], holdUntil: 0, said: '', bigUntil: 0 };
    }

    function drop(id: string, x: Built) {
        root.remove(x.group);
        x.geo.dispose(); x.bed.geometry.dispose();
        const bm = x.bed.material as MeshBasicMaterial;
        bm.map?.dispose(); bm.dispose();
        x.bumpers.geometry.dispose();
        x.pins.dispose(); x.ball.dispose(); x.screen.dispose(); x.lines.dispose();
        removeLamps(`bowling-${id}`);
        const i = solids.findIndex((s) => s.id === id);
        if (i >= 0) solids.splice(i, 1);
        built.delete(id);
        st.v++;
    }

    const down = (e: KeyboardEvent) => {
        if (!bowl.session) return;
        if (typingIn(e.target)) return;
        e.stopPropagation();
        if (e.code === 'Escape') { e.preventDefault(); if (bowl.picking) bowl.picking = false; else bowlAct.leave(); return; }
        if (!bowl.aiming || bowl.picking) return;
        if (e.code === 'Space') { e.preventDefault(); if (!spaceHeld && !e.repeat) { spaceHeld = true; meterAt = performance.now(); bowl.pulling = true; } return; }
        const step = e.shiftKey ? 0.01 : 0.04;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); bowl.x = Math.max(-BOWL_X_MOST, bowl.x - step); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); bowl.x = Math.min(BOWL_X_MOST, bowl.x + step); }
        if (e.code === 'KeyQ' || e.code === 'KeyE') bowl.aimX = Math.max(-BOWL_HW, Math.min(BOWL_HW, bowl.aimX + (e.code === 'KeyQ' ? -1 : 1) * step));
        if (e.code === 'KeyZ' || e.code === 'KeyC') bowlAct.spin(bowl.spin + (e.code === 'KeyZ' ? -0.25 : 0.25));
        if (e.code === 'KeyB') setBumpers(!bowl.bumpers);
    };
    // only Space's own keyup is the game's (as shuffleboard's)
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && spaceHeld) { spaceHeld = false; e.stopPropagation(); e.preventDefault(); bowlAct.roll(); } };
    const blur = () => { spaceHeld = trigger = false; bowl.pulling = false; bowl.power = 0; };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', blur);

    let aimKey = '', path: number[][] = [];
    const nameOf = (id: number, n: string) => (id === play.myId ? 'Du' : n);

    useTimedFrame('bowling', (_, dt) => {
        const px = me.position.x, pz = me.position.z, now = performance.now(), sNow = serverNow();
        let rack = false, hallNear = 0;
        for (const b of BOWL_BOARDS) {
            const t = tableHere(b), d = Math.hypot(t.x - px, t.z - pz), have = built.get(b.id);
            if (!have && d < NEAR) built.set(b.id, build(b));
            else if (have && (d > FAR || have.t.y !== t.y)) drop(b.id, have);
            const r = b.table?.rack;
            if (r && Math.hypot(r.x - px, r.z - pz) < RACK_REACH && Math.abs(me.position.y - t.y) < 1.5) rack = true;
            if (d < 28 && Math.abs(me.position.y - t.y) < 3) hallNear = Math.max(hallNear, 1 - d / 28);
        }
        const card = bowlCard.card;
        const mine = myBowlCard() ?? (card?.over && bowl.session && card.game === entered && card.seats.some(s => s.id === play.myId) ? card : null);
        live.built = mine ? built.get(mine.board) ?? null : null;
        if (mine && live.built && entered !== mine.game && !mine.over) {
            entered = mine.game;
            nav.reset();
            mode.reset();
            bowl.aimX = bowl.x = bowl.spin = 0;
            bowl.sentV = -1;
            bowl.session = true;
            bowl.picking = false;
            bowl.big = '';
        }
        const pad = (mine || (card?.over && entered === card.game)) && gamepad();
        if (pad && bowl.picking) picker.step(pad, () => { bowl.picking = false; });
        else if (pad && card?.over && !bowl.session) nav.step(pad, () => document.querySelector<HTMLButtonElement>('.bw-score .pl-end button:last-child')?.click());
        else if (pad && bowl.aiming) {
            const axis = (i: number) => Math.abs(pad.axes[i] ?? 0) > .14 ? pad.axes[i]! : 0;
            bowl.x = Math.min(BOWL_X_MOST, Math.max(-BOWL_X_MOST,bowl.x+axis(2)*dt*.6));
            bowl.aimX = Math.min(BOWL_HW, Math.max(-BOWL_HW,bowl.aimX+axis(0)*dt*.45));
            // before the first ball the d-pad and A choose how to play
            const choosing = !!mine && !mine.shot, left = hit(pad, BOWLING.left), right = hit(pad, BOWLING.right);
            if (left && !(choosing && pad.buttons[BUTTON.Left]?.pressed)) bowlAct.spin(bowl.spin-.25);
            if (right && !(choosing && pad.buttons[BUTTON.Right]?.pressed)) bowlAct.spin(bowl.spin+.25);
            if (hit(pad, BOWLING.ball)) { picker.reset(); bowl.picking = true; }
            if (hit(pad, BOWLING.bumpers)) setBumpers(!bowl.bumpers);
            if (choosing) { mode.step(pad, bowlAct.leave); aHold.rest(); }
            else {
                if (hit(pad, BOWLING.away)) bowlAct.leave();
                const a = aHold.look(pad);
                if (a === 'down' && !spaceHeld) { spaceHeld = byPad = true; meterAt = performance.now(); bowl.pulling = true; }
                else if (a && byPad) { spaceHeld = byPad = false; bowlAct.roll(); }
            }
            const power = pad.buttons[7]?.value ?? 0;
            if (power > .05 && !spaceHeld) { trigger = bowl.pulling = true; bowl.power = Math.max(bowl.power,power); }
            else if (trigger) { trigger = false; bowlAct.roll(); }
        } else { trigger = false; aHold.rest(); if (byPad) { byPad = false; blur(); } }
        let prompt: '' | 'roll' | 'rack' = '', roll = 0, rollG = 0;
        for (const x of built.values()) {
            x.group.visible = !roomHides(loadedHalls(), x.t.x, x.t.y, x.t.z);
            live.any = x;
            const f = foulZ(x.t.length);
            const c = cardFor(x.board), shot = c?.shot ?? null;
            const key = c && shot ? `${c.game}:${shot.at}` : '';
            const g = live.built === x && bowl.session ? 1 : distGain(Math.hypot(px - x.t.x, pz - x.t.z) * 0.6);
            if (key && key !== x.key) {
                x.key = key;
                const late = sNow - shot!.at > shot!.steps * BOWL_STEP_MS + 200;
                x.run = late ? null : bowlStart(bowlPinsFrom(shot!.from), shot!.cue);
                x.lb = shot!.cue.weight; x.hit = 0; x.at = shot!.at; x.steps = shot!.steps; x.said = late ? c!.mark : '';
                x.bumpers.visible = shot!.cue.bumpers === 1;
            }
            const run = x.run;
            if (run) {
                const want = Math.min(x.steps, Math.floor((sNow - x.at) / BOWL_STEP_MS));
                if (want - run.steps > STEPS_FRAME * 4) x.run = null;
                else {
                    bowlStep(run, Math.min(STEPS_FRAME, Math.max(0, want - run.steps)));
                    while (x.hit < run.hits.length) {
                        const h = run.hits[x.hit++]!;
                        if (h.k <= 1) bowlSounds.pin(h.v, g); else if (h.k === 2) bowlSounds.gutter(g); else if (h.k === 5) bowlSounds.bump(g); else bowlSounds.thud(g);
                    }
                    const sp = Math.hypot(run.ball.vx, run.ball.vy);
                    if (!run.ball.gone && g * 0.12 > rollG) { roll = sp; rollG = g * 0.12; }
                    if (run.done || run.steps >= x.steps) {
                        x.run = null;
                        x.hold = run.pins.map((p) => ({ x: p.x, y: p.y, tip: p.down ? 1 : 0, fx: p.fx, fy: p.fy, on: p.on }));
                        x.holdUntil = now + BOWL_HOLD_MS;
                    }
                }
            }
            // the mark, once the pins have fallen: on the lane's screen, big, and in the HUD for the bowler
            if (!x.run && c && shot && x.said !== c.mark + key) {
                x.said = c.mark + key;
                const w = markWord(c.mark);
                if (w && (c.mark === 'strike' || c.mark === 'spare')) {
                    if (c.mark === 'strike') bowlSounds.strike(g); else bowlSounds.spare(g);
                    if (mine && mine.board === x.board.id) { bowl.big = w; bowl.bigUntil = now + BIG_MS; }
                } else if (mine && mine.board === x.board.id) {
                    if (shot.down === 9) bowlSounds.close();
                    bowlNote(w || (shot.down === 9 ? 'En enda kvar!' : shot.down + ' käglor'), 2);
                }
                x.bigUntil = w && (c.mark === 'strike' || c.mark === 'spare') ? now + BIG_MS : 0;
            }
            const big = now < x.bigUntil ? markWord(c?.mark ?? '') : '';
            x.screen.draw(c, big, x.n, nameOf);
            // the pins: the ball under way, its pins kept a moment after, else as the card has them
            x.pins.begin();
            const r = x.run;
            if (r) {
                const contact = r.hits.some(h => h.k <= 1);
                for (const p of r.pins) if (p.on) {
                    const sway = !reduced.matches && !p.down && contact
                    ? Math.sin((r.steps + p.n * 12) * .035) * Math.min(.058, Math.hypot(p.vx,p.vy)*.2 + .013) : 0;
                    // A glancing hit rocks before the pin settles on its side.
                    const elapsed = r.steps - p.at;
                    const fall = Math.min(1, elapsed / 140);
                    const tip = !p.down ? Math.abs(sway) : reduced.matches ? fall
                        : fall * fall + .07 * Math.sin(elapsed / 16) * (1 - fall);
                    x.pins.put(-p.x, f + p.y, tip, p.down ? -p.fx : Math.sign(sway), p.down ? p.fy : 0);
                }
            } else if (now < x.holdUntil) {
                for (const p of x.hold) if (p.on) x.pins.put(-p.x, f + p.y, p.tip, -p.fx, p.fy);
            } else if (c) for (const p of c.pins) x.pins.put(-p.x, f + p.y);
            else for (let n = 1; n <= 10; n++) x.pins.put(-pinX(n), f + pinY(n));
            x.pins.end();
            const aiming = bowl.aiming && live.built === x && !!mine;
            if (r && !r.ball.gone) {
                const low = r.ball.gutter ? 0.06 : 0;
                x.ball.put(x.lb, -r.ball.x, f + r.ball.y, low, (r.ball.y / BOWL_R) % (Math.PI * 2));
            } else if (aiming) x.ball.put(bowl.weight || 12, -bowl.x, f - 0.15);
            else x.ball.hide();
            if (aiming) {
                x.bumpers.visible = bowl.bumpers;
                const k = `${bowl.x.toFixed(3)}:${bowl.aimX.toFixed(3)}:${bowl.spin}:${bowl.weight}:${bowl.bumpers}`;
                if (k !== aimKey) {
                    aimKey = k;
                    path = bowlPath(cueNow(AIM_POWER), BOWL_HEAD, 36);
                    bowl.short = path[path.length - 1]![1]! < BOWL_HEAD;
                }
                const segs: number[][] = [];
                for (let i = 1; i < path.length; i++) segs.push([-path[i - 1]![0]!, f + path[i - 1]![1]!, -path[i]![0]!, f + path[i]![1]!]);
                // and a ring where it is aimed at the head pin's row
                const ax = -bowl.aimX, ay = f + BOWL_HEAD - 0.4;
                if (!bowl.short) for (let i = 0; i < 12; i++) { const a0 = (i / 12) * Math.PI * 2, a1 = ((i + 1) / 12) * Math.PI * 2; segs.push([ax + Math.cos(a0) * 0.09, ay + Math.sin(a0) * 0.09, ax + Math.cos(a1) * 0.09, ay + Math.sin(a1) * 0.09]); }
                x.lines.set(segs, null);
                if (bowl.pulling && spaceHeld) { const ph = ((now - meterAt) / 1000 / (METER * Math.sqrt(bowl.weight / 12))) % 1; bowl.power = ph < 0.5 ? ph * 2 : 2 - ph * 2; }
            } else x.lines.hide();
            if (x === live.built) { bowl.rolling = !!r; const hide = !!r || now < x.holdUntil; if (bowl.hiding !== hide) bowl.hiding = hide; }
            const [tx, tz] = toTable(x.t, px, pz);
            // by the approach: within reach of the foul line, from behind it
            const near = Math.abs(tx) < 1.2 && tz < f + 0.4 && tz > f - APPROACH_REACH;
            if (mine && mine.board === x.board.id && mine.turn === play.myId && !r && near && !bowl.aiming && Math.abs(me.position.y - x.t.y) < 1.5) prompt = 'roll';
        }
        if (!prompt && rack && !bowl.session) prompt = 'rack';
        if (bowl.prompt !== prompt) bowl.prompt = prompt;
        if (bowlPress.pressed) {
            bowlPress.pressed = false;
            if (prompt === 'roll' && !bowl.session) takeBall(); else if (prompt === 'rack') bowl.picking = !bowl.picking;
        }
        if (bowl.picking && !prompt && !bowl.session) bowl.picking = false;
        rumble.set(rollG, roll);
        murmur.set(hallNear);

        const held = !!live.built && now < live.built.holdUntil;
        if (!mine && !card) entered = -1;
        if (bowl.session && (!mine || (mine.over && !bowl.rolling && !held))) bowlAct.leave();
        if (bowl.aiming && mine && (mine.over || mine.turn !== play.myId)) { bowl.aiming = false; bowl.pulling = false; bowl.power = 0; }
        const waiting = bowl.sentV === mine?.v && now - bowl.sentAt < 5000;
        if (bowl.session && !bowl.aiming && mine && !mine.over && mine.turn === play.myId && !bowl.rolling && !waiting && !held) takeBall();
        room(bowl.session ? live.built : null)?.update(now, reduced.matches);
        bowl.board = mine ? BOWL_BOARDS.find((b) => b.id === mine.board) ?? null : null;
        if (bowl.note && now > bowl.noteUntil) bowl.note = '';
        if (bowl.big && now > bowl.bigUntil) bowl.big = '';
    });

    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', down, true);
        window.removeEventListener('keyup', up, true);
        window.removeEventListener('blur', blur);
        room(null);
        for (const [id, x] of built) drop(id, x);
        mat.dispose(); bumpMat.dispose();
        rumble.stop(); murmur.set(0);
        live.built = null;
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && solids.map((c) => <Collider key={`${c.id} ${c.y}`} shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});

/** How far behind the foul line one may stand to take the ball (the approach and a little more). */
const APPROACH_REACH = 5.6;

export function bowlingProbe() {
    const c = bowlCard.card;
    return {
        lanes: BOWL_BOARDS.map((b) => b.id),
        card: c ? { game: c.game, board: c.board, turn: c.turn, pins: c.pins.length, mark: c.mark, over: c.over, winner: c.winner, level: c.level, teams: c.teams, seats: c.seats.map((s) => ({ id: s.id, name: s.name, side: s.side, rolls: s.rolls })) } : null,
        running: !!live.any?.run, shot: c?.shot ? { by: c.shot.by, down: c.shot.down, steps: c.shot.steps } : null,
        prompt: bowl.prompt, aiming: bowl.aiming, session: bowl.session, picking: bowl.picking, rolling: bowl.rolling,
        aim: { x: bowl.x, aimX: bowl.aimX, spin: bowl.spin, power: bowl.power, weight: bowl.weight, bumpers: bowl.bumpers },
    };
}
