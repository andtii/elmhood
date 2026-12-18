// Basket (section 59): the courts the tiles' boards stand at (games.json, kind 'basket', with a
// `table`: the half court with the hoop one plays at, on its hall's floor), drawn when the player is
// near; each shot played out here by the same simulation the server ran (basketSim.ts) on the shared
// clock, with its sounds, the net, the confetti and the big word. On my turn X takes the ball: the
// camera behind me at my place, the arc of the shot before it, a pull (the bar, a drag on the screen
// as a slingshot, or Space held) and let go throws it; the camera follows the ball to the hoop.
// As shuffleboard's (shuffle/Shuffle.tsx), whose store, prompt and session it follows.
import { component } from 'sigx';
import { Group, Vector3, type PerspectiveCamera } from 'three';
import {
    BK_AFTER_STEPS, BK_AIM_MOST, BK_BOT, BK_HAND_AHEAD, BK_HAND_Y, BK_RIM_Y, BK_SPOT_COUNT, BK_STEP_MS, bkArc, bkEffective, bkIdealPower, bkPerfect, bkSpot,
    bkStart, bkStep, bkToward, type Board, type BoardTable, type BkCard, type BkRun,
} from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { loadedHalls } from '../hall/found.ts';
import { tableHere } from '../hall/tables.ts';
import { roomHides } from '../hall/shown.ts';
import { serverNow } from '../net/clock.ts';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { bedPoints, tableSight } from '../games/sight.ts';
import { toTable, toWorld } from '../pool/frame.ts';
import { tableGroup } from '../pool/model.ts';
import { distGain } from '../pool/sound.ts';
import { typingIn } from '../hud/typing.ts';
import { Court, hoopLocal } from './model.ts';
import { bk, bkCard, bkNote, bkPress, myBkCard, sendBk } from './store.ts';
import { bkSounds } from './sound.ts';

const NEAR = 50, FAR = 65, REACH = 4, METER = 1.8, STEPS_FRAME = 1500, WORD_MS = 1900;

export const BK_BOARDS: Board[] = BOARDS.filter((b) => b.kind === 'basket' && !!b.table);

type Built = {
    board: Board; t: BoardTable; group: Group; court: Court;
    key: string; run: BkRun | null; hit: number; at: number; steps: number; said: boolean; pulse: number;
};

const live: { built: Built | null; cam: PerspectiveCamera | null; any: Built | null; ball: Vector3 | null } = { built: null, cam: null, any: null, ball: null };

function cardFor(b: Board): BkCard | null {
    const c = bkCard.card;
    if (!c || c.board !== b.id) return null;
    return play.games.some((q) => q.id === c.game) ? c : null;
}

/** A place I may shoot from now: the one the game says, or the one I picked. */
export function bkSpotFor(c: BkCard | null, picked: number): number {
    return c && c.spot >= 0 ? c.spot : Math.max(0, Math.min(BK_SPOT_COUNT - 1, picked));
}

function takeBall() {
    const c = myBkCard();
    bk.spot = bkSpotFor(c, bk.spot); bk.aim = 0; bk.power = 0; bk.pulling = false;
    bk.aiming = true; bk.session = true;
}

/** A point of the hoop's frame in the world. */
function world(t: BoardTable, x: number, y: number, z: number, out: Vector3): Vector3 {
    const l = hoopLocal(t, x, y, z, out), [wx, wz] = toWorld(t, l.x, l.z);
    return out.set(wx, t.y + l.y, wz);
}

/** The big word after a shot. */
function shotWord(c: BkCard): [string, boolean] {
    const s = c.shot!;
    if (s.made) return [s.pts === 3 ? (s.swish ? 'TREA! SWISH!' : 'TREA!') : s.swish ? 'SWISH!' : s.bank ? 'Bank!' : 'Korg!', true];
    return [Math.random() < 0.5 ? 'Nära!' : 'Miss', false];
}

export const bkAct = {
    shoot() {
        const c = myBkCard();
        bk.pulling = false;
        if (!c || !bk.aiming || bk.power < 0.04) { bk.power = 0; return; }
        const spot = bkSpotFor(c, bk.spot);
        bk.sentV = c.v; bk.sentAt = performance.now();
        sendBk({ type: 'basket', action: 'shot', spot, aim: bk.aim, power: bk.power, mode: 0, level: 0 });
        bkSounds.throw();
        bk.aiming = false; bk.power = 0;
    },
    leave() { bk.aiming = false; bk.session = false; bk.pulling = false; bk.power = 0; },
    /** a place picked (the mini court, W/S): only when the game lets me pick */
    pick(i: number) {
        const c = myBkCard();
        if (!c || c.spot >= 0 || !bk.aiming) return;
        bk.spot = (i + BK_SPOT_COUNT) % BK_SPOT_COUNT; bk.aim = 0;
    },
    aimBy(d: number) { bk.aim = Math.max(-BK_AIM_MOST, Math.min(BK_AIM_MOST, bk.aim + d)); },
};

const camAt = new Vector3(), camLook = new Vector3(), tmp = new Vector3();
let camW = 0;
/** My game at the hoop: behind me at my place while I aim, after the ball in the air, and from the side while the others shoot. */
export function basketCamera(cam: PerspectiveCamera, dt: number): boolean {
    live.cam = cam;
    const b = live.built, c = myBkCard();
    const want = bk.session && !!b && !!c ? 1 : 0;
    camW += (want - camW) * Math.min(1, dt * 4);
    if (camW < 0.01 || !b || !c) { camW = want ? camW : 0; return false; }
    const t = b.t;
    const spot = bk.aiming ? bkSpotFor(c, bk.spot) : c.shot ? c.shot.cue.spot : bkSpotFor(c, bk.spot);
    const s = bkSpot(spot), [fx, fz] = bkToward(spot) as [number, number];
    if (bk.aiming || !live.ball) {
        // behind the shooter, a little above the hands, looking at the rim
        world(t, s.x - fx * 3.4, 0, s.z - fz * 3.4, camAt); camAt.y += BK_HAND_Y + 0.85;
        world(t, 0, BK_RIM_Y - 0.35, 0, camLook);
    } else {
        // after the ball: behind and above it, the rim always in the picture
        const p = live.ball;
        world(t, s.x * 0.55 - fx * 2.6, 0, s.z * 0.55 - fz * 2.6, camAt); camAt.y += 3.1;
        world(t, 0, BK_RIM_Y - 0.2, 0, tmp);
        camLook.copy(tmp).lerp(p, 0.45);
    }
    cam.position.lerp(camAt, Math.min(1, camW * dt * 6 + (camW > 0.98 ? 0.05 : 0)));
    cam.lookAt(camLook);
    tableSight.now = { eye: cam.position.toArray(), bed: bedPoints(t, 6, 6, 1.2).map((q) => q) };
    return true;
}

export const Basket = component((ctx) => {
    const root = new Group();
    root.name = 'basket';
    const built = new Map<string, Built>();
    let meterAt = 0, spaceHeld = false;

    function build(b: Board): Built {
        const t = tableHere(b);
        const group = tableGroup(t.x, t.y, t.z, t.yaw);
        const court = new Court(t);
        group.add(court.group);
        root.add(group);
        return { board: b, t, group, court, key: '', run: null, hit: 0, at: 0, steps: 0, said: true, pulse: 0 };
    }
    function drop(id: string, x: Built) {
        root.remove(x.group);
        x.court.dispose();
        built.delete(id);
    }

    const down = (e: KeyboardEvent) => {
        if (!bk.session) return;
        if (typingIn(e.target)) return;
        e.stopPropagation();
        if (e.code === 'Escape') { e.preventDefault(); bkAct.leave(); return; }
        if (!bk.aiming) return;
        if (e.code === 'Space') { e.preventDefault(); if (!spaceHeld) { spaceHeld = true; meterAt = performance.now(); bk.pulling = true; } return; }
        const step = e.shiftKey ? 0.004 : 0.015;
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') { e.preventDefault(); bkAct.aimBy(-step); }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') { e.preventDefault(); bkAct.aimBy(step); }
        if (e.code === 'ArrowUp' || e.code === 'KeyW') { e.preventDefault(); bkAct.pick(bk.spot + 1); }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') { e.preventDefault(); bkAct.pick(bk.spot - 1); }
    };
    // only Space's own keyup is the game's (as shuffleboard's)
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && spaceHeld) { spaceHeld = false; e.stopPropagation(); e.preventDefault(); bkAct.shoot(); } };
    const blur = () => { spaceHeld = false; bk.pulling = false; bk.power = 0; };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    window.addEventListener('blur', blur);

    useTimedFrame('basket', (_s, dt) => {
        const px = me.position.x, pz = me.position.z, now = performance.now(), sNow = serverNow();
        for (const b of BK_BOARDS) {
            const t = tableHere(b), d = Math.hypot(t.x - px, t.z - pz), have = built.get(b.id);
            if (!have && d < NEAR) built.set(b.id, build(b));
            else if (have && (d > FAR || have.t.y !== t.y)) drop(b.id, have);
        }
        const mine = myBkCard();
        live.built = mine ? built.get(mine.board) ?? null : null;
        live.ball = null;
        let prompt: '' | 'shoot' = '', flying = false;
        for (const x of built.values()) {
            x.group.visible = !roomHides(loadedHalls(), x.t.x, x.t.y, x.t.z);
            live.any = x;
            const c = cardFor(x.board), shot = c?.shot ?? null;
            const key = c && shot ? `${c.game}:${shot.at}` : '';
            if (key && key !== x.key) {
                x.key = key;
                const late = sNow - shot!.at > (shot!.steps + BK_AFTER_STEPS) * BK_STEP_MS;
                x.run = late ? null : bkStart(bkEffective(shot!.cue));
                x.hit = 0; x.at = shot!.at; x.steps = shot!.steps; x.said = late;
                x.court.trailPush(null);
            }
            const g = distGain(Math.hypot(px - x.t.x, pz - x.t.z));
            const run = x.run;
            if (run && c && shot) {
                const want = Math.min(x.steps + BK_AFTER_STEPS, Math.floor((sNow - x.at) / BK_STEP_MS));
                if (want < 0) { /* not yet: the clocks differ a little */ }
                else if (want - run.steps > STEPS_FRAME * 4) x.run = null;
                else {
                    bkStep(run, Math.min(STEPS_FRAME, Math.max(0, want - run.steps)), true);
                    while (x.hit < run.hits.length) {
                        const h = run.hits[x.hit++]!;
                        if (h.k === 0) bkSounds.rim(h.v, g);
                        else if (h.k === 1) bkSounds.board(h.v, g);
                        else if (h.k === 2) bkSounds.bounce(h.v, g);
                        else bkSounds.swish(g);
                    }
                    // decided (as the server said): the word, the net, the crowd
                    if (!x.said && run.steps >= x.steps) {
                        x.said = true;
                        const [w, good] = shotWord(c);
                        bk.word = w; bk.wordGood = good; bk.wordUntil = now + WORD_MS;
                        if (good) { x.court.burst(shot.pts === 3 || shot.swish); bkSounds.cheer(shot.pts === 3 ? 2 : shot.swish ? 1.5 : 1, g); }
                        else bkSounds.aww(g);
                    }
                    if (run.steps >= x.steps + BK_AFTER_STEPS || (run.made !== 0 && want >= x.steps + BK_AFTER_STEPS)) x.run = null;
                }
            }
            const r = x.run;
            const ball = x.court.ball;
            if (r && Math.floor((sNow - x.at) / BK_STEP_MS) >= 0) {
                hoopLocal(x.t, r.ball.x, r.ball.y, r.ball.z, ball.position);
                ball.rotation.x += dt * 9;
                ball.visible = true;
                x.court.trailPush(ball.position);
                flying = flying || x === live.built;
                if (x === live.built) live.ball = world(x.t, r.ball.x, r.ball.y, r.ball.z, new Vector3());
            } else { ball.visible = false; x.court.trailPush(null); }
            // the ball in hand: at my place, the arc of the shot ahead of it
            const aiming = bk.aiming && live.built === x && !!mine;
            const held = x.court.held;
            const spot = bkSpotFor(mine, bk.spot);
            if (aiming) {
                const s = bkSpot(spot), [fx, fz] = bkToward(spot) as [number, number];
                hoopLocal(x.t, s.x + fx * BK_HAND_AHEAD, BK_HAND_Y - (bk.pulling ? bk.power * 0.25 : 0), s.z + fz * BK_HAND_AHEAD, held.position);
                held.visible = true;
                if (bk.pulling && spaceHeld) { const ph = ((now - meterAt) / 1000 / METER) % 1; bk.power = ph < 0.5 ? ph * 2 : 2 - ph * 2; }
                const p = bk.pulling ? bk.power : bkIdealPower(spot);
                const perfect = bk.pulling && bkPerfect(spot, bk.power);
                x.court.arc(bkArc({ spot, aim: bk.aim, power: p }, bk.pulling ? 0.75 : 0.4, 14), perfect);
            } else { held.visible = false; x.court.arc(null, false); }
            x.pulse += dt;
            const others = !!c && c.turn !== play.myId && !c.over;
            x.court.marks(aiming ? spot : c && c.spot >= 0 ? c.spot : others && c.shot ? c.shot.cue.spot : -1, mine ? mine.spot : -1, aiming, x.pulse);
            x.court.update(dt);
            const [tx, tz] = toTable(x.t, px, pz);
            const edge = Math.max(Math.abs(tx) - x.t.width / 2, Math.abs(tz) - x.t.length / 2);
            if (mine && mine.board === x.board.id && mine.turn === play.myId && !r && edge < REACH && !bk.aiming) prompt = 'shoot';
        }
        bk.flying = flying;
        if (bk.prompt !== prompt) bk.prompt = prompt;
        if (bkPress.pressed) { bkPress.pressed = false; if (prompt === 'shoot') takeBall(); }
        if (bk.session && (!mine || mine.over)) bkAct.leave();
        if (bk.aiming && mine && mine.turn !== play.myId) { bk.aiming = false; bk.pulling = false; bk.power = 0; }
        // my turn again: the ball comes back to me (after the last shot has been seen and said)
        const waiting = bk.sentV === mine?.v && now - bk.sentAt < 5000;
        if (bk.session && !bk.aiming && mine && mine.turn === play.myId && !bk.flying && !waiting && now > bk.wordUntil - WORD_MS * 0.4) takeBall();
        if (mine && mine.spot >= 0) bk.spot = mine.spot;
        document.body.classList.toggle('bk-aiming', bk.session);
        bk.board = mine ? BK_BOARDS.find((b) => b.id === mine.board) ?? null : null;
        if (bk.note && now > bk.noteUntil) bk.note = '';
        if (bk.word && now > bk.wordUntil) bk.word = '';
    });

    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', down, true);
        window.removeEventListener('keyup', up, true);
        window.removeEventListener('blur', blur);
        for (const [id, x] of built) drop(id, x);
        live.built = null;
        document.body.classList.remove('bk-aiming');
    });

    return () => <primitive object={root} />;
});

/** Told in a line (the HUD): a shot's points as the card has it. */
export const bkSay = (text: string) => bkNote(text, 2.6);

export function basketProbe() {
    const c = bkCard.card;
    return {
        boards: BK_BOARDS.map((b) => b.id),
        built: live.any ? { board: live.any.board.id, x: live.any.t.x, y: live.any.t.y, z: live.any.t.z, yaw: live.any.t.yaw } : null,
        card: c ? { game: c.game, board: c.board, mode: c.mode, level: c.level, turn: c.turn, spot: c.spot, team: c.team, begun: c.begun, over: c.over, winner: c.winner, why: c.why, players: c.players.map((p) => ({ id: p.id, name: p.name, side: p.side, pts: p.pts, made: p.made, shots: p.shots, station: p.station, letters: p.letters, out: p.out })) } : null,
        shot: c?.shot ?? null, running: !!live.any?.run, bot: c?.turn === BK_BOT,
        aiming: bk.aiming, session: bk.session, prompt: bk.prompt, flying: bk.flying, word: bk.word, aim: { spot: bk.spot, aim: bk.aim, power: bk.power },
    };
}
