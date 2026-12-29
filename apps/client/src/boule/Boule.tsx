// Boule (section 62): the courts the tiles' boards stand at (games.json, kind 'boule', with a
// `table`: the court's middle, its yaw and outer size), drawn when the player is near; the balls as
// the server's card says, and each throw played out here by the same simulation the server ran
// (bouleSim.ts) on the shared clock, with its clacks and crunches. While I play the court has the
// camera, as a round of disc golf has: behind the throwing ring on my turn, after the ball while it
// flies and rolls, over the jack when it has stopped. My throw is aimed with the arc that shows where
// it lands and rolls (the same simulation, on the balls lying there: the hand's wobble on the server
// makes the real one a little off). Keys here, pointers and touch in BouleHud.tsx.
import { BOULE, hits } from '../input/games.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import { padNav } from '../games/pad.ts';
import { gamepad } from '../input/pad.ts';
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { Group, Mesh, MeshStandardMaterial, Plane, Raycaster, Vector2, Vector3, type BufferGeometry, type PerspectiveCamera } from 'three';
import {
    BOULE_STEP_MS, BOULE_PAUSE_MS, BOULE_SETTLE_MS, bouleAimed, bouleBalls, bouleHw, bouleLen, boulePowerFor, bouleStart, bouleStep, circleY, type Board, type BoardTable, type BouleBall, type BouleCard, type BouleRun, type BouleSpot,
} from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { serverNow } from '../net/clock.ts';
import { BOARDS } from '../games/boards.ts';
import { isPutAway, play } from '../games/state.ts';
import { tableSight, bedPoints } from '../games/sight.ts';
import { tableHere } from '../hall/tables.ts';
import { toTable, toWorld } from '../pool/frame.ts';
import { tableGroup } from '../pool/model.ts';
import { typingIn } from '../hud/typing.ts';
import { AimArc, Balls, buildCourt, circleMesh, Measure } from './model.ts';
import { distWord, roundWords, SIDE_COLOUR, standings } from './rules.ts';
import { boule, bouleCard, bouleNote, boulePress, myBouleCard, sendBoule } from './store.ts';
import { bouleGain, bouleSounds } from './sound.ts';

const NEAR = 70, FAR = 90, STEPS_FRAME = 2400, LOOK_MS = 2600, METER = 2.4;
/** How far off straight down the court one may aim (rad): bouleDir's 40°, a little inside it. */
export const AIM_MAX = 0.68;
/** The loft's three steps: roll, half lob, lob. */
export const LOFTS = [0.08, 0.5, 0.92];

export const BOULE_BOARDS: Board[] = BOARDS.filter((b) => b.kind === 'boule' && !!b.table);

export type Built = {
    board: Board; t: BoardTable; len: number; hw: number; group: Group; geo: BufferGeometry; gravel: Mesh; ring: Mesh;
    balls: Balls; arc: AimArc; measures: Measure[];
    key: string; run: BouleRun | null; hit: number; at: number; steps: number; kind: number; rollAt: number;
    /** the last throw's balls, kept a moment when a round ends (the card's court is empty then) */
    hold: BouleSpot[]; holdUntil: number;
    /** when the last throw came to rest: the camera looks at the jack a moment */
    restedAt: number;
    preview: string; previewAt: number;
};

type View = ReturnType<typeof import('./evening.ts')['room']>;
let view: View | undefined;
const live: { built: Built | null; cam: PerspectiveCamera | null } = { built: null, cam: null };

function cardFor(b: Board): BouleCard | null {
    const c = bouleCard.card;
    if (!c || c.board !== b.id) return null;
    return play.games.some((q) => q.id === c.game) ? c : null;
}

/** My side in the card (0 when I watch). */
export const mySide = (c: BouleCard | null) => c?.seats.find((s) => s.id === play.myId)?.side ?? 0;

const ray = new Raycaster(), ndc = new Vector2(), ground = new Plane(new Vector3(0, 1, 0), 0), hitP = new Vector3();
function screenToCourt(px: number, py: number): [number, number] | null {
    const b = live.built, cam = view?.camera ?? live.cam;
    if (!b || !cam) return null;
    ndc.set((px / innerWidth) * 2 - 1, -(py / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, cam);
    ground.constant = view ? 0 : -b.t.y;
    if (!ray.ray.intersectPlane(ground, hitP)) return null;
    return view ? [hitP.x, hitP.z] : toTable(b.t, hitP.x, hitP.z);
}

const clampAim = (a: number) => Math.max(-AIM_MAX, Math.min(AIM_MAX, a));

export const bouleAct = {
    shoot() {
        const c = myBouleCard(), j = c?.balls.find(s => s.kind === 1);
        if (!c || !j || !boule.aiming) return;
        const rival = standings(c.balls, c.sides).find(s => s.side !== mySide(c));
        const ball = rival && nearestOf(c.balls, rival.side, j);
        if (!ball) return;
        const dy = ball.y - circleY(c.len);
        boule.aim = clampAim(Math.atan2(ball.x, dy));
        boule.power = boulePowerFor(c.len, Math.hypot(ball.x, dy) + 1.65);
        boule.spin = 0;
        boule.loft = LOFTS[0]!;
    },
    throw() {
        const c = myBouleCard();
        boule.pulling = false;
        if (!c || !boule.aiming) return;
        boule.sentV = c.v; boule.sentAt = performance.now();
        sendBoule({ type: 'boule', action: 'throw', dx: Math.sin(boule.aim), dy: Math.cos(boule.aim), power: boule.power, loft: boule.loft, spin: boule.spin, level: 0 });
        bouleSounds.toss(boule.power);
        boule.measure = false; boule.aiming = false; boule.view = 'look';
    },
    /** Step aside from the court (the game goes on: my turns wait, then pass) or come back. */
    away(on: boolean) { boule.away = on; boule.pulling = false; if (on) boule.aiming = false; },
    /** A point on the screen: the throw aimed there, as far as there. */
    touch(px: number, py: number) {
        const b = live.built, p = screenToCourt(px, py);
        if (!b || !p) return;
        const y0 = circleY(b.len), dy = p[1] - y0;
        if (dy < 0.5) return;
        boule.aim = clampAim(Math.atan2(p[0], dy));
        boule.power = boulePowerFor(b.len, Math.hypot(p[0], dy));
    },
    /** Where on the screen the throw is aimed (px); null before the court has the camera. */
    target(): { x: number; y: number } | null {
        const b = live.built, cam = view?.camera ?? live.cam;
        if (!b || !cam) return null;
        const d = bouleAimed(b.len, boule.power), x = Math.sin(boule.aim) * d, y = circleY(b.len) + Math.cos(boule.aim) * d;
        if (view) hitP.set(x, 0, y); else { const [wx, wz] = toWorld(b.t, x, y); hitP.set(wx, b.t.y, wz); }
        hitP.project(cam);
        return hitP.z < 1 ? { x: (hitP.x + 1) / 2 * innerWidth, y: (1 - hitP.y) / 2 * innerHeight } : null;
    },
    nudge(aim: number, power: number) {
        boule.aim = clampAim(boule.aim + aim);
        boule.power = Math.max(0, Math.min(1, boule.power + power));
    },
};

const camAt = new Vector3(), camLook = new Vector3(), want = new Vector3(), wantLook = new Vector3();
let camW = 0;
/** While I play: the court's camera, eased between its views. */
export function bouleCamera(cam: PerspectiveCamera, dt: number): boolean {
    live.cam = cam;
    if (view) return false;
    const b = live.built, c = myBouleCard();
    const on = boule.on && !!b && !!c;
    if (!on || !b) {
        if (camW > 0) camW = Math.max(0, camW - dt * 4);
        return false;
    }
    const t = b.t, y0 = circleY(b.len), now = performance.now();
    const run = b.run;
    const ball = run ? run.balls[run.balls.length - 1] : null;
    const jack = (c!.balls.find((s) => s.kind === 1)) ?? null;
    let px: number, py: number, ph: number, lx: number, ly: number, lh: number;
    if (boule.aiming || (!run && boule.view === 'aim')) {
        const sx = Math.sin(boule.aim), sy = Math.cos(boule.aim);
        px = -sx * 2.2; py = y0 - sy * 2.2; ph = 2.1;
        lx = sx * 6; ly = y0 + sy * 6; lh = 0;
    } else if (ball && ball.on) {
        // after the ball: behind it, a little above, closing in as it slows
        px = ball.x * 0.6; py = Math.max(y0 - 2.2, ball.y - 2.6); ph = 1.5 + ball.h * 0.6;
        lx = ball.x; ly = ball.y + 0.8; lh = ball.h * 0.7;
    } else if (jack && now - b.restedAt < LOOK_MS) {
        px = jack.x * 0.7; py = jack.y - 2.1; ph = 1.55;
        lx = jack.x; ly = jack.y; lh = 0;
    } else {
        // watching: high behind the ring, the whole court in sight
        const fy = jack ? jack.y : y0 + 6;
        px = 0; py = y0 - 3.2; ph = 3.1;
        lx = jack ? jack.x * 0.5 : 0; ly = (y0 + fy) / 2 + 1.5; lh = 0;
    }
    const [wx, wz] = toWorld(t, px, py), [vx, vz] = toWorld(t, lx, ly);
    want.set(wx, t.y + ph, wz); wantLook.set(vx, t.y + lh, vz);
    const k = Math.min(1, dt * (run ? 4.5 : 3));
    if (camW < 0.01) { camAt.copy(cam.position); camLook.copy(wantLook); }
    camW = Math.min(1, camW + dt * 2.5);
    camAt.lerp(want, k); camLook.lerp(wantLook, k);
    cam.position.lerpVectors(cam.position, camAt, camW);
    cam.lookAt(camLook);
    tableSight.now = { eye: cam.position.toArray(), bed: bedPoints(t, 2 * b.hw, b.len, 0.05) };
    return true;
}

/** Where the throw now aimed would go: the ball's flight to its landing and its roll to rest. */
function previewOf(c: BouleCard, x: Built, side: number): { flight: number[][]; roll: number[][] } {
    const run = bouleStart(bouleBalls(c.balls), x.len, x.hw, c.jackNext ? 1 : 0, side, { dx: Math.sin(boule.aim), dy: Math.cos(boule.aim), power: boule.power, loft: boule.loft, spin: boule.spin });
    const b = run.balls[run.balls.length - 1]!;
    const flight: number[][] = [], roll: number[][] = [];
    let landed = false, lx = b.x, ly = b.y;
    flight.push([b.x, b.y, b.h]);
    for (let i = 0; i < 4000 && !run.done; i++) {
        bouleStep(run, 4);
        if (!b.on) break;
        if (!landed && run.hits.some((h) => h.k === 1 && h.b === run.balls.length - 1)) landed = true;
        const d = Math.hypot(b.x - lx, b.y - ly);
        if (d > (landed ? 0.32 : 0.22)) { (landed ? roll : flight).push([b.x, b.y, landed ? 0 : b.h]); lx = b.x; ly = b.y; }
    }
    if (b.on) (landed ? roll : flight).push([b.x, b.y, 0]);
    return { flight, roll };
}

export const Boule = component((ctx) => {
    const room = useTableRoom<Built, View>(() => import('./evening.ts'), bouleNote);
    const pad = padNav('.bl-end', '.on'), hit = hits();
    let court: Built | undefined;
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'boule';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const built = new Map<string, Built>();
    const solids: { id: string; vertices: Float32Array; indices: Uint32Array }[] = [];
    let meterAt = 0, spaceHeld = false, aimedAt = 0;

    function build(b: Board): Built {
        const t = tableHere(b), len = bouleLen(t.length), hw = bouleHw(t.width);
        const { geo, gravel, solid } = buildCourt(len, hw);
        const group = tableGroup(t.x, t.y, t.z, t.yaw);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = true; mesh.receiveShadow = true;
        const ring = circleMesh(circleY(len));
        const balls = new Balls(), arc = new AimArc(), measures = [0, 1, 2, 3].map(() => new Measure());
        group.add(mesh, gravel, ring, balls.boules, balls.rings, balls.jack, arc.dots, arc.land, arc.stop);
        for (const m of measures) group.add(m.line, m.label);
        root.add(group);
        const v = solid.vertices.slice(), c = Math.cos(t.yaw), s = Math.sin(t.yaw);
        for (let i = 0; i < v.length; i += 3) {
            const x = v[i]!, z = v[i + 2]!;
            v[i] = t.x + x * c + z * s; v[i + 1] = v[i + 1]! + t.y; v[i + 2] = t.z - x * s + z * c;
        }
        solids.push({ id: b.id, vertices: v, indices: solid.indices });
        st.v++;
        return { board: b, t, len, hw, group, geo, gravel, ring, balls, arc, measures, key: '', run: null, hit: 0, at: 0, steps: 0, kind: 0, rollAt: 0, hold: [], holdUntil: 0, restedAt: 0, preview: '', previewAt: 0 };
    }

    function drop(id: string, x: Built) {
        root.remove(x.group);
        x.geo.dispose(); x.gravel.geometry.dispose();
        const gm = x.gravel.material as MeshStandardMaterial;
        gm.map?.dispose(); gm.dispose();
        x.ring.geometry.dispose(); (x.ring.material as MeshStandardMaterial).dispose();
        x.balls.dispose(); x.arc.dispose();
        for (const m of x.measures) m.dispose();
        const i = solids.findIndex((s) => s.id === id);
        if (i >= 0) solids.splice(i, 1);
        built.delete(id);
        st.v++;
    }

    const down = (e: KeyboardEvent) => {
        if (!boule.on || typingIn(e.target)) return;
        if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); bouleAct.away(true); return; }
        if (e.code === 'KeyM' && !e.repeat && !boule.rolling) { e.stopPropagation(); e.preventDefault(); boule.measure = !boule.measure; return; }
        if (!boule.aiming) return;
        e.stopPropagation();
        if (e.code === 'Space') { e.preventDefault(); if (!spaceHeld) { spaceHeld = true; meterAt = performance.now(); boule.pulling = true; } return; }
        if (e.code === 'KeyF') bouleAct.shoot();
        if (e.code === 'Enter') { e.preventDefault(); bouleAct.throw(); return; }
        const fine = e.shiftKey ? 0.25 : 1;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); bouleAct.nudge(0.02 * fine, 0); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); bouleAct.nudge(-0.02 * fine, 0); }
        if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); bouleAct.nudge(0, 0.02 * fine); }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); bouleAct.nudge(0, -0.02 * fine); }
        if (e.code === 'Digit1' || e.code === 'Digit2' || e.code === 'Digit3') boule.loft = LOFTS[Number(e.code.slice(5)) - 1]!;
        // skruv: Q bends it left on the screen (+x on the court, seen from the ring), E right
        if (e.code === 'KeyQ') boule.spin = Math.min(1, Math.round((boule.spin + 0.25) * 4) / 4);
        if (e.code === 'KeyE') boule.spin = Math.max(-1, Math.round((boule.spin - 0.25) * 4) / 4);
    };
    // only Space's own keyup is the game's: a key held when the turn came is let go in town
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && spaceHeld) { spaceHeld = false; e.stopPropagation(); e.preventDefault(); bouleAct.throw(); } };
    const blur = () => { spaceHeld = false; boule.pulling = false; };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', blur);

    useTimedFrame('boule', (_, dt) => {
        const px = me.position.x, pz = me.position.z, now = performance.now(), sNow = serverNow();
        for (const b of BOULE_BOARDS) {
            const t = b.table!, d = Math.hypot(t.x - px, t.z - pz), have = built.get(b.id);
            if (!have && d < NEAR) built.set(b.id, build(b));
            else if (have && d > FAR && !(myBouleCard()?.board === b.id)) drop(b.id, have);
        }
        const mine = myBouleCard();
        live.built = mine ? built.get(mine.board) ?? null : null;
        const listener = live.cam && boule.on ? live.cam.position : me.position;
        for (const x of built.values()) {
            const c = cardFor(x.board), shot = c?.shot ?? null;
            const key = c && shot ? `${c.game}:${shot.at}` : '';
            if (key && key !== x.key) {
                if (x === court) boule.measure = false;
                x.key = key;
                const late = sNow - shot!.at > shot!.steps * BOULE_STEP_MS + 300;
                x.run = late ? null : bouleStart(bouleBalls(shot!.from), x.len, x.hw, shot!.kind, shot!.side, shot!.cue);
                if (late && c!.jackNext && c!.round > 1 && c!.balls.length === 0) bouleNote(c!.note || roundWords(c!, play.myId), 3.5);
                x.hit = 0; x.at = shot!.at; x.steps = shot!.steps; x.kind = shot!.kind;
            }
            const g = x === court ? 1 : bouleGain(Math.hypot(listener.x - x.t.x, listener.z - x.t.z));
            const run = x.run;
            if (run) {
                const wantSteps = Math.min(x.steps, Math.floor((sNow - x.at) / BOULE_STEP_MS));
                if (wantSteps - run.steps > STEPS_FRAME * 4) x.run = null;
                else {
                    bouleStep(run, Math.min(STEPS_FRAME, Math.max(0, wantSteps - run.steps)));
                    while (x.hit < run.hits.length) {
                        const h = run.hits[x.hit++]!;
                        if (x === court) view?.impact(h, run);
                        if (h.k === 0) (h.j ? bouleSounds.tock : bouleSounds.clack)(h.v, g);
                        else if (h.k === 1) bouleSounds.land(h.v, g * (h.j ? 0.4 : 1));
                        else bouleSounds.board(h.v, g);
                    }
                    // the gravel under the rolling balls
                    if (now - x.rollAt > 110) {
                        x.rollAt = now;
                        let v = 0;
                        for (const b of run.balls) if (b.on && b.h <= 0) v = Math.max(v, Math.hypot(b.vx, b.vy));
                        if (v > 0.15) bouleSounds.roll(v, g);
                    }
                    if (run.done || run.steps >= x.steps) {
                        x.run = null;
                        x.restedAt = now;
                        if (c && x === court && x.kind === 0) {
                            const result = standings(run.balls.filter(b => b.on), c.sides);
                            const close = !!result[1] && result[1].best - result[0]!.best < .05;
                            if (close || (result[0]?.best ?? 1) <= .1) bouleSounds.measure(close);
                        }
                        // the round's last throw: its balls stay a moment, where everybody looks
                        if (c && c.jackNext && c.balls.length === 0) {
                            x.hold = run.balls.filter((b) => b.on).map((b) => ({ kind: b.kind, side: b.side, x: b.x, y: b.y }));
                            x.holdUntil = now + BOULE_PAUSE_MS + BOULE_SETTLE_MS;
                            if (c.round > 1 || c.over) bouleNote(c.note || roundWords(c, play.myId), 3.5);
                        } else if (c?.note) bouleNote(c.note, 3);
                    }
                }
            }
            // the balls: the throw's while it runs, else the card's (or the last round's a moment)
            x.balls.begin();
            const r = x.run;
            let shown: BouleSpot[] = [];
            if (r) { for (const b of r.balls) if (b.on) x.balls.put(b.kind, b.side, b.x, b.y, Math.max(0, b.h)); }
            else {
                shown = c && c.balls.length === 0 && now < x.holdUntil ? x.hold : c ? c.balls : [];
                for (const s of shown) x.balls.put(s.kind, s.side, s.x, s.y, 0);
            }
            x.balls.end();
            // the measuring lines, once all lies still
            const st2 = r || !c ? [] : standings(shown, c.sides);
            const jack = shown.find((s) => s.kind === 1);
            for (let i = 0; i < x.measures.length; i++) {
                const s = st2[i], m = x.measures[i]!;
                const ball = s && jack ? nearestOf(shown, s.side, jack) : null;
                if (!s || !jack || !ball) { m.hide(); continue; }
                m.set(jack.x, jack.y, ball.x, ball.y, distWord(s.best), SIDE_COLOUR[s.side]!, i === 0);
            }
            // the aim arc: only mine, only while I aim
            // (shown once the camera is back behind the ring: on the way its dots would pass in front of it)
            const aiming = boule.aiming && live.built === x && !!mine && (view || now - aimedAt > 900);
            if (aiming) {
                if (boule.pulling && spaceHeld) { const ph = ((now - meterAt) / 1000 / METER) % 1; boule.power = ph < 0.5 ? ph * 2 : 2 - ph * 2; }
                const pk = `${boule.aim.toFixed(4)}|${boule.power.toFixed(3)}|${boule.loft}|${boule.spin}|${mine!.v}`;
                if (pk !== x.preview && now - x.previewAt > 45) {
                    x.preview = pk; x.previewAt = now;
                    const p = previewOf(mine!, x, mySide(mine));
                    x.arc.set(p.flight, p.roll, mine!.jackNext ? '#ffd21f' : SIDE_COLOUR[mySide(mine)]!);
                }
            } else if (x.preview) { x.preview = ''; x.arc.hide(); }
            if (x === live.built) boule.rolling = !!r;
        }
        // whose turn it is, and the court's camera and keys while I play
        boule.on = !!mine && !boule.away;
        if (!mine) { boule.away = false; boule.measure = false; boule.aiming = false; boule.view = 'look'; }
        const waiting = boule.sentV === mine?.v && now - boule.sentAt < 5000;
        const held = !!live.built && (now < live.built.holdUntil || now - live.built.restedAt < BOULE_SETTLE_MS);
        const myTurn = !!mine && mine.turn === play.myId && !boule.rolling && !waiting && !held && !!live.built;
        if (boule.on && myTurn && !boule.aiming) {
            boule.measure = false;
            boule.aiming = true; boule.view = 'aim'; boule.pulling = false; aimedAt = now;
            // a fresh aim: straight at the jack, or for the jack the middle of its range
            const b = live.built!, j = mine!.balls.find((s) => s.kind === 1), y0 = circleY(b.len);
            if (j) { boule.aim = clampAim(Math.atan2(j.x, j.y - y0)); boule.power = boulePowerFor(b.len, Math.hypot(j.x, j.y - y0)); }
            else { boule.aim = 0; boule.power = boulePowerFor(b.len, 7.5); }
        }
        if (boule.aiming && (!myTurn || !boule.on)) { boule.aiming = false; boule.pulling = false; boule.view = 'look'; }
        const card = bouleCard.card;
        const finished = card?.over && !isPutAway(card.game) && card.seats.some(s => s.id === play.myId) && play.games.some(g => g.id === card.game);
        const wanted = !boule.away && (mine || finished) && card ? built.get(card.board) : undefined;
        court = wanted;
        view = room(wanted ?? null);
        if (wanted && card) {
            const gp = gamepad();
            if (gp && finished) pad.step(gp, () => document.querySelectorAll<HTMLButtonElement>('.bl-end button')[1]?.click());
            else if (gp) {
                const fire = hit(gp, BOULE.throw);
                if (hit(gp, BOULE.measure) && !boule.rolling) boule.measure = !boule.measure;
                if (hit(gp, BOULE.away)) bouleAct.away(true);
                if (boule.aiming) {
                    const axis = (v = 0) => Math.abs(v) > .14 ? v * Math.abs(v) : 0;
                    bouleAct.nudge(-axis(gp.axes[0]) * dt * .34, -axis(gp.axes[1]) * dt * .38);
                    if (hit(gp, BOULE.loft)) boule.loft = LOFTS[(LOFTS.indexOf(boule.loft) + 1) % LOFTS.length]!;
                    if (hit(gp, BOULE.left)) boule.spin = Math.min(1, boule.spin + .25);
                    if (hit(gp, BOULE.right)) boule.spin = Math.max(-1, boule.spin - .25);
                    if (hit(gp, BOULE.shoot)) bouleAct.shoot();
                    if (fire) bouleAct.throw();
                }
            }
            view?.draw(now, card.jackNext);
        }
        if (boulePress.pressed) { boulePress.pressed = false; if (mine && boule.away) bouleAct.away(false); }
        boule.board = mine ? BOULE_BOARDS.find((b) => b.id === mine.board) ?? null : null;
        if (boule.note && now > boule.noteUntil) boule.note = '';
    });

    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', down, true);
        window.removeEventListener('keyup', up, true);
        window.removeEventListener('blur', blur);
        view = room(null);
        for (const [id, x] of built) drop(id, x);
        mat.dispose();
        live.built = null;
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && solids.map((c) => <Collider key={c.id} shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});

/** Side `side`'s ball nearest the jack. */
function nearestOf(spots: BouleSpot[], side: number, jack: BouleSpot): BouleSpot | null {
    let best: BouleSpot | null = null, d = Infinity;
    for (const s of spots) {
        if (s.kind !== 0 || s.side !== side) continue;
        const e = Math.hypot(s.x - jack.x, s.y - jack.y);
        if (e < d) { d = e; best = s; }
    }
    return best;
}

/** The ball in the air or rolling (for the HUD's "flyger"), null when all lies still. */
export function bouleMoving(): BouleBall | null {
    const r = live.built?.run;
    return r ? r.balls[r.balls.length - 1] ?? null : null;
}

export function bouleProbe() {
    const c = bouleCard.card;
    return {
        courts: BOULE_BOARDS.map((b) => b.id), built: !!live.built,
        card: c ? { game: c.game, board: c.board, turn: c.turn, balls: c.balls, round: c.round, score: c.score, over: c.over, winner: c.winner, jackNext: c.jackNext, sides: c.sides, team: c.team, note: c.note, seats: c.seats.map((s) => ({ id: s.id, name: s.name, side: s.side, balls: s.balls, thrown: s.thrown })) } : null,
        run: !!live.built?.run, camW, cam: live.cam ? live.cam.position.toArray().map((v) => Math.round(v * 10) / 10) : null,
        on: boule.on, aiming: boule.aiming, rolling: boule.rolling, away: boule.away, aim: { aim: boule.aim, power: boule.power, loft: boule.loft, spin: boule.spin },
        shot: c?.shot ? { at: c.shot.at, steps: c.shot.steps, kind: c.shot.kind } : null,
    };
}
