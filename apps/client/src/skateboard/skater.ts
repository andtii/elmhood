// The player on a board, one fixed tick at a time: rolling on the ground with the player's own body
// (like a bicycle, bikes/cycle.ts), popping ollies and flying off kickers, tricks in the air,
// grinding rails and ledges (park ones, and the town's benches and low walls), riding the
// quarterpipes along their curve, and falling off. Also taking a board from a rack, carrying it and
// putting it back. The board is a bicycle to the server (protocol bikes.ts: its id is its rack
// place), so nothing new goes over the wire: others see where we are, and what we do by `anim`.
import { BIKE_REACH, wrapAngle } from '@elmhood/protocol';
import type { PlayerBody } from '../physics/playerBody.ts';
import { FOOT } from '../physics/playerBody.ts';
import { PLAYER } from '../physics/motor.ts';
import type { Avatar } from '../player/avatar.ts';
import { away, bikes, leave, take } from '../bikes/store.ts';
import { holdAt, lipAhead, onJump } from '../mtb/trails.ts';
import { headway, clear } from '../bikes/headway.ts';
import { CLIMBS, headwayOf } from '../bikes/ride.ts';
import { genTileAt, heightAt } from '../world/terrain.ts';
import { sim } from '../physics/loop.ts';
import { GROUND_QUERY_GROUPS } from '../physics/groups.ts';
import { surfaceAt } from '../ambience/town.ts';
import { environment } from '../sky/environment.ts';
import { remotes, poseAt } from '../net/net.ts';
import { riders } from '../bikes/store.ts';
import { loadJson, saveJson } from '../storage.ts';
import { BOARDS, BOARD_KINDS, trickName, type BoardKind } from './kinds.ts';
import { carve, intoBend, SCHOOL, type Carve } from './circuit.ts';
import { ParkRun } from './run.ts';
import { ahead, railLength, type Grindable } from './park.ts';
import { PLACES, boardKindOf, built, isBoardId, parkAt } from './parks.ts';
import { BAIL_TIME, blockedRoll, boundAim, gripOf, newRoll, popSpeed, PopBuffer, pump, stepRoll, type Grip, type Roll } from './ride.ts';
import { catchRail, railTrick, onRail, stepGrind, type Grind } from './grind.ts';
import { enterQuarter, quarterPose, quarterView, rollOut, stepQuarter, type OnQuarter } from './quarter.ts';
import { ANIM, attempt, balancePoints, catchAir, flipOf, grabOf, isGrab, endCombo, loseCombo, newAir, newCombo, quiet, score, stepAir, type Air, type Combo } from './tricks.ts';
import { RiddenBoard } from './model.ts';
import { manual, stepBalance, type Manual } from './balance.ts';
import { catchSpin, poseWithTurn, stepSpin } from './rotation.ts';
import { accent, boardSound, clack } from './sound.ts';
import { boardUi } from './ui.ts';

const G = PLAYER.gravity;
/** How near (m) a rack's middle one must be to borrow a board, and to put one back. */
export const RACK_NEAR = 3;
/** Within RACK_NEAR of one place one reaches the whole rack (a rack is some 4 m long): what the picker
 *  counts, what can be taken and where one is put back. */
export const RACK_REACH = RACK_NEAR + 2;

const RUN_KEY = 'elmhood:skate-run';
const BEST_KEY = 'elmhood:skate-best';

/** What the frames ask of the ticks: held keys, and presses kept until a tick takes them. */
export type BoardInput = { ahead: number; aim: number; steer: number; fast: boolean; jump: boolean; flip: boolean; grab: boolean; pressed: boolean };

type Mode = 'bank' | 'ground' | 'air' | 'grind' | 'quarter' | 'bail';

export class Skater {
    /** riding a board (else carrying it, or none) */
    on = false;
    carrying = false;
    id = 0;
    kind: BoardKind = 'skate';
    mode: Mode = 'ground';
    roll: Roll = newRoll(0);
    readonly input: BoardInput = { ahead: 0, aim: 0, steer: 0, fast: false, jump: false, flip: false, grab: false, pressed: false };
    /** the anim others see, and how far the board is tipped up (rad) */
    anim = 'sb';
    tip = 0;
    model: RiddenBoard | null = null;
    private run?: ParkRun;
    startRun() {
        const site = built.get(SCHOOL);
        if (!site) return;
        // A replay starts a fresh line even when launched while rolling.
        loseCombo(this.combo);
        boardUi.total = 0;
        this.run = new ParkRun(site.park, performance.now());
        boardUi.runPoints = boardUi.marks = boardUi.resultUntil = 0;
        boardUi.seconds = this.run.seconds;
        boardUi.timed = true;
        boardUi.gap = boardUi.long = false;
    }

    private finishRun() {
        const run = this.run;
        if (!run) return;
        boardUi.runPoints = run.points;
        boardUi.timed = false;
        boardUi.resultUntil = performance.now() + 6500;
        boardUi.runCombo = run.bestCombo;
        boardUi.newBest = run.points > boardUi.runBest;
        if (boardUi.newBest) saveJson(RUN_KEY, boardUi.runBest = run.points);
        this.run = undefined;
    }

    private clock(x: number, y: number, z: number) {
        const run = this.run!;
        const floor = built.get(SCHOOL)?.slab(x, z);
        run.sample(x, z, floor == null ? Infinity : y - floor, this.mode);
        boardUi.gap = run.gap; boardUi.long = run.long; boardUi.marks = run.mask;
        const rolling = this.mode === 'ground' || this.mode === 'bank';
        if (run.finished(performance.now(), rolling || this.mode === 'bail')) {
            if (rolling) {
                const done = endCombo(this.combo);
                if (done) this.told(`Kombo ${done}`, done);
            }
            this.finishRun();
        }
        boardUi.seconds = run.seconds;
    }

    readonly combo: Combo = newCombo(boardUi.best = Number(loadJson(BEST_KEY)) || 0);

    private air: Air = newAir(0);
    private grind: Grind | null = null;
    private bank: Carve | null = null;
    private quarter: { o: OnQuarter; floor: number } | null = null;
    private bailT = 0;
    private held = 0;          // s the jump key has been held (the crouch)
    private wasHeld = false;
    private readonly pop = new PopBuffer();
    private flipLeft = 0;
    private canFlick = true;
    private flipSide = 0;
    private flipAhead = 0;
    private holdLeft = 0;
    private holdSide = 0;
    private holdAhead = 0;
    private wheelie: Manual | null = null;
    private railMove = 'grind';
    private reversed = false;
    private fakie = false;
    private revertLeft = 0;
    private turning = 0;
    pulse = 0;

    private get flying() { return this.mode === 'air' || !!this.quarter?.o.air; }
    get aboveLip() { return this.quarter?.o.ay ?? 0; }
    get manual() { return !!this.wheelie; }
    get balancing() { return !!this.wheelie || !!this.grind; }
    get pose() {
        let turn = this.reversed ? Math.PI : 0;
        if (this.flying) {
            turn += this.air.spin.degrees * Math.PI / 180;
            if (this.quarter) turn += wrapAngle(quarterView(this.quarter.o) - this.yaw);
        }
        return poseWithTurn(this.anim, turn - Math.PI * this.turning / .27);
    }
    private popped = false;
    private fell = false;
    private airFor = 0;
    private slope = 0;         // the ground's slope along our way (rad) at the last tick
    private prevY = 0;
    private takeoff?: { x: number; z: number; grass: boolean };
    private discover(spot: string) {
        boardUi.spot = spot;
        boardUi.spotUntil = performance.now() + 2300;
    }
    private grip: Grip = gripOf('skate', 'asphalt');
    private draft = false;
    private rails: Grindable[] = [];
    private lookIn = 0;

    get yaw() { return this.roll.yaw; }
    chaseYaw(aim: number, motion: boolean) {
        const o = this.quarter?.o;
        if (o?.air && motion) return quarterView(o, true);
        return this.yaw + (motion ? wrapAngle(aim - this.yaw) * 0.32 : 0);
    }
    get speed() { return this.mode === 'quarter' && this.quarter ? Math.hypot(this.quarter.o.vs, this.quarter.o.vl) : Math.abs(this.roll.v); }
    get has() { return this.on || this.carrying; }

    // ---------- taking, carrying, putting back ----------

    /** Take board `id` from where it stands (a rack place or loose), and ride it. */
    takeBoard(b: PlayerBody, id: number, at: { x: number; y: number; z: number }, avatar: Avatar, yaw: number) {
        take(id, at.x, at.y, at.z);
        this.id = id; this.kind = boardKindOf(id);
        this.model?.dispose();
        this.model = new RiddenBoard(id, this.kind);
        this.model.seat(avatar);
        this.ride(b, yaw);
    }

    /** On the board we hold. */
    ride(b: PlayerBody, yaw: number) {
        boardUi.spotUntil = boardUi.resultUntil = 0;
        this.on = true; this.carrying = false;
        this.roll = newRoll(yaw, Math.max(0, -b.motor.vx * Math.sin(yaw) - b.motor.vz * Math.cos(yaw)) * 0.7);
        this.takeoff = undefined;
        this.mode = 'ground'; this.bank = null; this.grind = null; this.quarter = null; this.bailT = 0; this.held = 0; this.wasHeld = false;
        this.pop.left = this.flipLeft = this.airFor = this.slope = this.lookIn = 0;
        this.input.flip = this.input.pressed = this.reversed = this.fakie = false;
        this.canFlick = true;
        this.holdLeft = this.revertLeft = this.turning = this.pulse = 0;
        this.wheelie = null;
        this.tip = 0; this.anim = 'sb';
        b.cycling(true);
        boardUi.riding = true; boardUi.carrying = false; boardUi.kind = this.kind;
    }

    /** Off it, onto the feet, carrying it. */
    stepOff(b: PlayerBody) {
        if (!this.on) return;
        this.end();
        if (this.mode === 'quarter' || this.mode === 'grind' || this.mode === 'bank') this.toGround(b, 0, 0);
        this.on = false; this.carrying = true;
        b.cycling(false);
        const v = Math.min(3, Math.abs(this.roll.v));
        b.motor.vx = -Math.sin(this.roll.yaw) * v; b.motor.vz = -Math.cos(this.roll.yaw) * v;
        boardUi.riding = false; boardUi.carrying = true;
    }

    /** Put it in the rack place nearest (any free one), or (`loose`) down here. */
    putDown(b: PlayerBody, yaw: number, loose: boolean) {
        if (!this.has) return;
        if (this.on) this.stepOff(b);
        const { x, y, z } = b.curr;
        const place = loose ? null : this.freePlace(x, z);
        if (place) leave(place.id, place.x, groundBelow(place.x, y, place.z), place.z, place.yaw);
        else {
            // beside us, and on whatever is below: let go in the air, on a rail or up a quarterpipe it falls
            const rx = Math.cos(yaw), rz = -Math.sin(yaw), side = clear(x, y, z, rx, rz, 0.8) ? 0.5 : -0.5;
            const lx = x + rx * side, lz = z + rz * side;
            leave(0, lx, groundBelow(lx, y, lz), lz, yaw);
        }
        this.forget(b);
    }

    /** The board is gone (the server put us off, or we left it): no message. */
    forget(b: PlayerBody | null) {
        if (this.on) this.end();
        this.on = false; this.carrying = false; this.id = 0;
        this.takeoff = undefined;
        this.mode = 'ground'; this.bank = null; this.grind = null; this.quarter = null;
        this.model?.dispose(); this.model = null;
        b?.cycling(false);
        boardUi.riding = false; boardUi.carrying = false; boardUi.grinding = false;
        boardSound.on = false;
    }

    /** The free rack place nearest (x, z), within reach of a rack. */
    freePlace(x: number, z: number) {
        let best: { id: number; x: number; z: number; yaw: number } | null = null, d = RACK_REACH;
        const taken = new Set<number>();
        for (const b of away.values()) if (!b.rider && b.slot) taken.add(b.slot);
        for (const [id, p] of PLACES) {
            const e = Math.hypot(p.x - x, p.z - z);
            if (e >= d || taken.has(id) || !away.has(id)) continue;
            if (id !== this.id && p.kind !== this.kind) continue;   // each kind has its own places
            d = e; best = p;
        }
        return best;
    }

    /** Each physical board stays tied to its home id, even in a different slot. */
    choices(x: number, z: number) {
        const slots = new Map<number, number>();
        for (const b of away.values()) if (!b.rider && b.slot && isBoardId(b.slot)) slots.set(b.slot, b.id);
        const ids: number[] = [];
        for (const [id, p] of PLACES) {
            if (Math.hypot(p.x - x, p.z - z) > RACK_REACH) continue;
            const board = slots.get(id) ?? (away.has(id) ? 0 : id);
            if (board) ids.push(board);
        }
        return ids;
    }

    schoolRack(x: number, z: number) {
        if (!this.rackNear(x, z, SCHOOL)) return false;
        boardUi.runBest = Number(loadJson(RUN_KEY)) || 0;
        return true;
    }

    rackNear(x: number, z: number, school?: string) {
        for (const p of PLACES.values()) if ((!school || p.park === school) && Math.hypot(p.x - x, p.z - z) <= RACK_NEAR) return true;
        return false;
    }

    /** A loose board on the ground within reach, nobody's. */
    looseNear(x: number, y: number, z: number) {
        let best: { id: number; x: number; y: number; z: number } | null = null, d = BIKE_REACH;
        for (const b of away.values()) {
            if (b.rider || b.slot || !isBoardId(b.id)) continue;
            const e = Math.hypot(b.x - x, b.z - z);
            if (e < d && Math.abs(b.y - y) < 1.5) { d = e; best = { id: b.id, x: b.x, y: b.y, z: b.z }; }
        }
        return best;
    }

    /** Which kinds the rack near has places for, in its order. */
    kindsNear(x: number, z: number): BoardKind[] {
        const out = new Set<BoardKind>();
        for (const p of PLACES.values()) if (Math.hypot(p.x - x, p.z - z) <= RACK_REACH) out.add(p.kind);
        return BOARD_KINDS.filter((k) => out.has(k));
    }

    // ---------- five times a second ----------

    /** What is underfoot, who rides ahead of us, what there is to grind. */
    look(x: number, y: number, z: number, dt: number) {
        this.lookIn -= dt;
        if (this.lookIn > 0) return;
        this.lookIn = 0.2;
        const park = parkAt(x, z);
        if (park && Math.abs(park.y - y) < 1.5) boardSound.surface = 'park';
        else {
            const t = genTileAt(x, z);
            const snow = environment.snowCover ?? 0;
            boardSound.surface = this.kind === 'bmx' && holdAt(x, z) && snow <= 0.35 ? 'gravel' : t ? surfaceAt(t, x, z, snow) : 'asphalt';
        }
        if (this.takeoff && this.mode === 'air' && boardSound.surface === 'grass') this.takeoff.grass = true;
        this.grip = gripOf(this.kind, boardSound.surface);
        // drafting: 1..4 m behind another rider going our way
        this.draft = false;
        const now = performance.now(), pose = { x: 0, y: 0, z: 0, yaw: 0, anim: '' }, f = ahead(this.roll.yaw);
        for (const [cid, bid] of riders) {
            if (!isBoardId(bid) || cid === bikes.me()) continue;
            const r = remotes.get(cid);
            if (!r) continue;
            poseAt(r, now, pose);
            if (!pose.anim.startsWith('sb')) continue;
            const dx = pose.x - x, dz = pose.z - z, along = dx * f.x + dz * f.z, across = Math.abs(dx * f.z - dz * f.x);
            if (along > 1 && along < 4 && across < 1 && Math.abs(wrapAngle(pose.yaw - this.roll.yaw)) < 0.45) this.draft = true;
        }
        // rails: the parks', and the town's benches and low walls and guard rails near
        this.rails = [];
        for (const b of built.values()) for (const g of b.rails) if (Math.hypot((g.ax + g.bx) / 2 - x, (g.az + g.bz) / 2 - z) < 20) this.rails.push(g);
        const t = genTileAt(x, z);
        if (t) {
            for (const p of t.props) {
                if (p.kind !== 'bench' || Math.abs(p.p[0] - x) > 10 || Math.abs(p.p[1] - z) > 10) continue;
                const gy = p.y ?? heightAt(p.p[0], p.p[1]);
                if (gy == null) continue;
                const a = p.a ?? 0, c = Math.cos(a) * 0.85, s = -Math.sin(a) * 0.85;
                this.rails.push({ ax: p.p[0] - c, az: p.p[1] - s, ay: gy + 0.46, bx: p.p[0] + c, bz: p.p[1] + s, by: gy + 0.46, spot: 'Bänken', ledge: true });
            }
            for (const w of t.barriers ?? []) {
                if (w.h > 0.9 || (w.kind !== 'wall' && w.kind !== 'guard_rail' && w.kind !== 'retaining_wall')) continue;
                for (let i = 0; i + 1 < w.pts.length; i++) {
                    const [ax, az] = w.pts[i], [bx, bz] = w.pts[i + 1];
                    if (Math.min(Math.abs(ax - x) + Math.abs(az - z), Math.abs(bx - x) + Math.abs(bz - z)) > 30) continue;
                    const ya = heightAt(ax, az), yb = heightAt(bx, bz);
                    if (ya == null || yb == null) continue;
                    this.rails.push({ ax, az, ay: ya + w.h, bx, bz, by: yb + w.h, spot: w.kind === 'guard_rail' ? 'Vägräcket' : 'Muren', ledge: w.kind !== 'guard_rail' });
                }
            }
        }
    }

    // ---------- one fixed tick ----------

    tick(b: PlayerBody, dt: number) {
        const i = this.input, c = b.curr;
        if (this.run) this.clock(c.x, c.y, c.z);
        else if (boardUi.resultUntil && (i.flip || i.jump || i.pressed ||
            (performance.now() > boardUi.resultUntil - 5200 && (i.ahead || i.steer)))) boardUi.resultUntil = 0;
        this.look(c.x, c.y, c.z, dt);
        this.pulse = Math.max(0, this.pulse - dt * 3);
        this.turning = Math.max(0, this.turning - dt);
        this.revertLeft = Math.max(0, this.revertLeft - dt);
        if (i.pressed) {
            this.holdLeft = .17;
            this.holdSide = i.steer;
            this.holdAhead = i.ahead;
            i.pressed = false;
        } else this.holdLeft = Math.max(0, this.holdLeft - dt);
        // the crouch: held, then let go, pops
        const released = this.wasHeld && !i.jump && this.mode !== 'bail';
        const edge = this.mode === 'ground' && this.airFor > 0 && this.airFor <= PLAYER.coyote;
        const ready = this.mode === 'bank' || this.mode === 'grind' || (this.mode === 'ground' && (b.motor.grounded || edge));
        const pop = this.pop.tick(released, this.held, ready, dt, PLAYER.buffer);
        if (i.flip && BOARDS[this.kind].flips) {
            this.flipLeft = 0.18;
            this.flipSide = i.steer; this.flipAhead = i.ahead;
        } else this.flipLeft = Math.max(0, this.flipLeft - dt);
        i.flip = false;
        if (i.jump) this.held += dt;
        const heldFor = this.pop.held;
        if (!i.jump) this.held = 0;
        this.wasHeld = i.jump;

        switch (this.mode) {
            case 'bail': return this.bailTick(b, dt);
            case 'grind': return this.grindTick(b, pop || this.flipLeft > 0, heldFor, dt);
            case 'quarter': return this.quarterTick(b, dt);
            case 'bank': return this.bankTick(b, pop, heldFor, dt);
        }
        // onto a quarterpipe?
        if (b.motor.grounded || this.mode === 'air') {
            const sn = -Math.sin(this.roll.yaw), cs = -Math.cos(this.roll.yaw);
            const vx = this.mode === 'air' ? b.motor.vx : sn * this.roll.v, vz = this.mode === 'air' ? b.motor.vz : cs * this.roll.v;
            for (const bt of built.values()) for (const { q, floor } of bt.quarters) {
                const o = enterQuarter(q, c.x, c.y, c.z, vx, vz, floor);
                if (o && (this.mode !== 'air' || b.motor.vy <= 0)) {
                    if (this.mode === 'air' && !this.landed(b)) return;
                    this.wheelie = null;
                    this.quarter = { o, floor }; this.mode = 'quarter';
                    return this.quarterTick(b, dt);
                }
            }
        }
        if (this.mode === 'air') return this.airTick(b, dt);
        if (b.motor.grounded && !pop && !this.flipLeft && !this.wheelie && built.has(SCHOOL)) {
            const entry = intoBend(c.x, c.z, this.yaw, this.roll.v);
            if (entry && Math.abs(c.y - (built.get(SCHOOL)?.slab(c.x, c.z) ?? Infinity)) < .2) {
                this.bank = entry; this.mode = 'bank';
                return this.bankTick(b, false, 0, dt);
            }
        }
        this.groundTick(b, pop, heldFor, ready, dt);
    }

    private bankTick(b: PlayerBody, pop: boolean, heldFor: number, dt: number) {
        const r = this.roll, i = this.input;
        const p = carve(this.bank!, r.v, i.steer, dt);
        const floor = built.get(SCHOOL)?.slab(p.x, p.z);
        const jump = pop || this.flipLeft > 0;
        r.yaw = p.yaw; r.rate = 0; this.tip = 0;
        r.v = Math.max(0, r.v + Math.min(.95, (10 - r.v) * .75) * dt - Math.max(0, -i.ahead) * 9 * dt);
        this.anim = i.jump ? 'sb-crouch' : 'sb';
        boardSound.v = r.v;
        if (floor != null) {
            b.reset();
            b.moveTo(p.x, floor + p.h + FOOT + .01, p.z, dt);
        }
        const done = quiet(this.combo, dt);
        if (done) this.told(`Kombo ${done}`, done);
        if (!p.end && !jump && r.v > 1 && floor != null) return;
        this.bank = null;
        this.toGround(b, -Math.sin(r.yaw) * r.v, -Math.cos(r.yaw) * r.v);
        if (jump) {
            b.motor.vy = popSpeed(this.kind, heldFor, G);
            this.toAir(b.curr.y);
            this.flick(); this.anim = ANIM[this.air.trick];
            clack(.07, 1100);
        }
    }

    private groundTick(b: PlayerBody, pop: boolean, heldFor: number, ready: boolean, dt: number) {
        const i = this.input, r = this.roll, c = b.curr;
        // F on the ground: an ollie with the flip in it
        const flip = this.flipLeft > 0 && ready;
        if (flip) { pop = true; heldFor = 0.3; }
        if (this.revertLeft && (this.holdLeft || i.grab)) {
            this.revertLeft = 0;
            this.reversed = !this.reversed; this.fakie = this.reversed;
            this.turning = .27;
            this.told(score(this.combo, this.kind, 'revert'));
            this.holdLeft = .16;
            this.holdAhead = i.ahead;
        }
        if (!i.grab || r.v < 1.2) this.wheelie = null;
        if (this.holdLeft && !this.wheelie && !pop && ready) {
            this.wheelie = manual(this.holdAhead, r.v);
            if (this.wheelie) this.holdLeft = 0;
        }
        const m = this.wheelie;
        if (m && !pop) {
            if (!stepBalance(m, this.kind, i.steer, dt)) return this.bail(b);
            // A tap alone cannot be farmed for multipliers.
            if (m.time >= .2) {
                if (m.time - dt < .2) this.told(score(this.combo, this.kind, m.nose ? 'nmanual' : 'manual'));
                balancePoints(this.combo, m.time, dt, 85);
            }
        }
        const lip = this.kind === 'bmx' ? lipAhead(c.x, c.z, r.yaw) : Infinity;
        // on the hill's trails: packed dirt (or snow), and the bends' banks hold it
        const hold = this.kind === 'bmx' ? holdAt(c.x, c.z) : 0, grip = hold ? { top: 1.05, drag: 0.1, hold } : this.grip;
        const ramp = hold > 1.5 || (this.kind === 'bmx' && onJump(c.x, c.z));
        stepRoll(this.kind, r, { ahead: m ? 0 : i.ahead, aim: m ? r.yaw : i.aim, fast: i.fast, slope: this.slope, grip, draft: this.draft, block: ramp || parkAt(c.x, c.z) ? 99 : headway(c.x, c.y, c.z, r.yaw, this.slope, r.v) }, dt);
        const sn = -Math.sin(r.yaw), cs = -Math.cos(r.yaw);
        const grounded = b.motor.grounded;
        if (grounded) { b.motor.vx = sn * r.v; b.motor.vz = cs * r.v; }
        this.popped = false;
        // The front tyre reaches the lip half a metre before the rider. Lift there,
        // before the controller snaps the bike down the back of the ramp.
        const takeoff = grounded && r.v > 4 && lip <= 0.5 + r.v * dt;
        if (pop || takeoff) {
            b.motor.vy = pop ? popSpeed(this.kind, heldFor, G) : Math.min(4.5, r.v * 0.54);
            this.popped = true;
            clack(0.07, 1100);
        }
        if (pop && !parkAt(c.x, c.z) && boardSound.surface === 'asphalt') this.takeoff = { x: c.x, z: c.z, grass: false };
        const slopeBefore = this.slope;
        this.prevY = c.y;
        b.step(dt, { x: sn * r.v, z: cs * r.v, jump: false });
        // The controller projects horizontal motion onto the inclined dirt face.
        // That small horizontal shortfall is climbing, not a series of crashes.
        const got = b.motor.vx * sn + b.motor.vz * cs;
        blockedRoll(r, headwayOf(got, r.v, ramp || this.slope > CLIMBS), dt);
        r.yaw = wrapAngle(r.yaw + b.turned);
        // the ground's slope along our way: for hills, and for flying off a kicker's lip
        const g = b.ground;
        this.slope = g && b.motor.grounded ? Math.atan(-(g.nx * sn + g.nz * cs) / Math.max(0.2, g.ny)) : this.slope * 0.9;
        this.tip += (this.slope - this.tip) * Math.min(1, dt * 12);
        if (!b.motor.grounded) {
            this.airFor += dt;
            const launch = grounded && !this.popped && slopeBefore > 0.12 ? r.v * Math.sin(slopeBefore) : 0;
            if (launch > 0.5) b.motor.vy = Math.max(b.motor.vy, launch);
            if (this.popped || launch > 0.5 || this.airFor > PLAYER.coyote) {
                this.toAir(this.prevY);
                if (flip) this.flick();
            }
        } else this.airFor = 0;
        const done = !m && this.mode === 'ground' && quiet(this.combo, dt);
        if (done) this.told(`Kombo ${done}`, done);
        this.anim = this.mode === 'air' ? ANIM[this.air.trick] : m ? m.nose ? 'sb-nmanual' : 'sb-manual' : i.jump ? 'sb-crouch' : r.pushing ? 'sb-push' : this.kind === 'long' && i.ahead < -0.1 && r.v > 4 ? 'sb-power' : 'sb';
        boardSound.on = true; boardSound.rush = this.kind === 'bmx'; boardSound.v = Math.abs(r.v); boardSound.grinding = false;
    }

    private toAir(fromY: number) {
        this.wheelie = null;
        this.mode = 'air';
        this.canFlick = true;
        this.air = newAir(fromY);
        this.fell = false;
        this.airFor = 0;
    }

    private flick() {
        if (this.flipLeft && attempt(this.kind, this.air, this.combo, 'flip', this.flipSide, this.flipAhead)) this.flipLeft = 0;
        if (this.holdLeft && attempt(this.kind, this.air, this.combo, 'grab', this.holdSide, this.holdAhead)) this.holdLeft = 0;
    }

    /** Give the press a pose even on frames between physics ticks. */
    previewFlick() {
        const i = this.input, b = BOARDS[this.kind], full = this.combo.special >= 1;
        if (this.mode === 'bail' || (this.flying && (this.air.trick || !this.canFlick))) return;
        if (i.flip && b.flips && (this.mode !== 'quarter' || this.flying))
            this.anim = ANIM[flipOf(i.steer, b.bars ? 0 : i.ahead, full)];
        else if (i.pressed && this.flying)
            this.anim = ANIM[b.bars ? 'grab' : grabOf(i.steer, i.ahead, full)];
    }

    private advanceTrick(y: number, dt: number) {
        const before = this.air.trick;
        stepSpin(this.air.spin, this.input.steer, dt);
        stepAir(this.air, y, this.input.grab, dt);
        if (before && !this.air.trick && !isGrab(before)) clack(.04, 1350);
    }

    private catch(contact: 'flat' | 'quarter' | 'rail') {
        const n = this.combo.mult;
        if (this.fell || !catchAir(this.kind, this.air, this.combo, contact, performance.now())) return false;
        if (catchSpin(this.air.spin).reverse) {
            this.reversed = !this.reversed;
            this.fakie = false;
        }
        if (n !== this.combo.mult) this.told(this.combo.last);
        return true;
    }

    private airTick(b: PlayerBody, dt: number) {
        const i = this.input, c = b.curr;
        // On the last part of the descent save the flick for the next pop.
        this.canFlick = b.motor.vy >= 0 || c.y - this.air.from > .65;
        if (this.canFlick) this.flick();
        this.advanceTrick(c.y, dt);
        // A/D steer a little in the air
        const sp = Math.hypot(b.motor.vx, b.motor.vz);
        if (sp > 0.5 && i.steer) {
            const a = -i.steer * .36 * dt, ca = Math.cos(a), sa = Math.sin(a);
            const vx = b.motor.vx * ca + b.motor.vz * sa, vz = -b.motor.vx * sa + b.motor.vz * ca;
            b.motor.vx = vx; b.motor.vz = vz;
        }
        if (sp > 0.5) this.roll.yaw = Math.atan2(-b.motor.vx, -b.motor.vz);
        // onto a rail?
        const g = catchRail(this.kind, this.rails, c.x, c.y, c.z, this.prevY, b.motor.vx, b.motor.vy, b.motor.vz);
        this.prevY = c.y;
        if (g && !this.air.trick && !this.fell) {
            if (!this.catch('rail')) return this.bail(b);
            this.takeoff = undefined;
            if (g.rail.spot) this.discover(g.rail.spot);
            this.railMove = railTrick(this.kind, g, i.steer);
            this.told(score(this.combo, this.kind, this.railMove));
            this.grind = g; this.mode = 'grind';
            clack(0.05, 1800);
            return;
        }
        b.step(dt, { x: b.motor.vx, z: b.motor.vz, jump: false });
        this.tip *= 1 - Math.min(1, dt * 6);
        this.anim = ANIM[this.air.trick];
        boardSound.on = true; boardSound.v = 0; boardSound.grinding = false;
        if (b.motor.grounded) this.landed(b);
    }

    /** The wheels touch down: clean, or a fall. */
    private landed(b: PlayerBody) {
        const a = this.air;
        this.mode = 'ground';
        const sp = Math.hypot(b.motor.vx, b.motor.vz);
        // landed going another way than the board points: the speed along it is kept
        this.roll.v = sp;
        clack(0.06 + Math.min(0.05, a.height * 0.03), 700);
        if (!this.catch('flat')) { this.bail(b); return false; }
        const from = this.takeoff;
        this.takeoff = undefined;
        if (from?.grass && Math.hypot(b.curr.x - from.x, b.curr.z - from.z) > 3) {
            const { x, z } = b.curr, tile = genTileAt(x, z);
            if (tile && surfaceAt(tile, x, z, environment.snowCover ?? 0) === 'asphalt') this.discover('Över gräsremsan');
        }
        if (a.done.length) this.roll.v = pump(this.kind, sp, this.combo.mult);
        if (this.input.grab) { this.holdLeft = .16; this.holdAhead = this.input.ahead; }
        return true;
    }

    private grindTick(b: PlayerBody, pop: boolean, heldFor: number, dt: number) {
        const g = this.grind!, i = this.input;
        const from = g.t;
        const out = stepGrind(this.kind, g, i.steer, dt, 9.81);
        this.run?.grind(Math.abs(g.t - from) * railLength(g.rail));
        const p = onRail(g);
        this.roll.yaw = p.yaw; this.roll.v = g.v; this.tip = 0;
        b.reset();
        b.moveTo(p.x, p.y + FOOT + 0.03, p.z, dt);
        balancePoints(this.combo, g.time, dt, 150);
        this.anim = 'sb-' + this.railMove;
        boardSound.on = true; boardSound.grinding = true; boardSound.slide = g.slide; boardSound.ledge = g.rail.ledge; boardSound.v = g.v;
        if (out === 'on' && !pop) return;
        // off it: the end, a pop, a fall
        const sn = -Math.sin(p.yaw), cs = -Math.cos(p.yaw);
        b.reset();
        b.motor.vx = sn * g.v; b.motor.vz = cs * g.v;
        if (out === 'fall') {
            // off to the side we leaned, and down
            const s = Math.sign(g.balance) || 1;
            b.motor.vx += cs * -s * 1.5; b.motor.vz += -sn * -s * 1.5;
            b.motor.vy = 0.5;
            this.toAir(p.y); this.fell = true;
            this.grind = null;
            return;
        }
        b.motor.vy = pop ? popSpeed(this.kind, heldFor, G) * 0.85 : 1.2;
        if (pop) { const s = i.steer; b.motor.vx += cs * s * 1.5; b.motor.vz += -sn * s * 1.5; clack(0.06, 1100); }
        this.toAir(p.y);
        if (pop) this.flick();
        this.grind = null;
    }

    private quarterTick(b: PlayerBody, dt: number) {
        const qd = this.quarter!, o = qd.o, i = this.input;
        const wasAir = o.air;
        const out = stepQuarter(o, i.steer, dt, G);
        if (o.air && !wasAir) { this.air = newAir(qd.floor + o.q.h); clack(0.03, 1600); }
        if (o.air) {
            this.canFlick = o.avy > 0 || o.ay > 1.6;
            if (this.canFlick) this.flick();
            this.advanceTrick(qd.floor + o.q.h + o.ay, dt);
        }
        if (wasAir && !o.air) {
            // back in over the coping
            clack(.05, 800);
            if (!this.catch('quarter')) {
                this.toGround(b, 0, 0);
                return this.bail(b);
            }
            this.revertLeft = .6;
        }
        const p = quarterPose(o, qd.floor);
        b.reset();
        b.moveTo(p.x, p.y + FOOT, p.z, dt);
        this.roll.yaw = p.yaw; this.roll.v = Math.abs(o.air ? o.avy : o.vs);
        // Level off within the first metre above the coping so the rider
        // can spin upright, then match the curve again on re-entry.
        this.tip = ((o.air ? o.avy : o.vs) >= 0 ? p.tip : -p.tip) / (1 + o.ay * 1.5);
        if (!o.air && this.revertLeft && (i.grab || this.holdLeft)) this.holdLeft = .17;
        this.anim = o.air ? ANIM[this.air.trick] : 'sb';
        boardSound.on = true; boardSound.v = o.air ? 0 : Math.abs(o.vs); boardSound.grinding = false;
        if (out === 'out') { if (this.revertLeft) this.revertLeft = .17; const v = rollOut(o); this.toGround(b, v.vx, v.vz); }
        else if (out === 'off') {
            const v = rollOut(o);
            this.quarter = null;
            b.reset(); b.motor.vx = v.vx * 0.5; b.motor.vz = v.vz * 0.5; b.motor.vy = o.air ? o.avy : 0;
            this.toAir(p.y);
        }
    }

    /** Back on the flat, moving (vx, vz). */
    private toGround(b: PlayerBody, vx: number, vz: number) {
        this.bank = null; this.quarter = null; this.grind = null;
        this.mode = 'ground';
        const sp = Math.hypot(vx, vz);
        if (sp > 0.1) this.roll.yaw = Math.atan2(-vx, -vz);
        this.roll.v = sp;
        b.motor.vx = vx; b.motor.vz = vz; b.motor.vy = 0;
        this.tip = 0; this.slope = 0;
    }

    private bail(b: PlayerBody) {
        this.wheelie = null; this.revertLeft = this.turning = 0;
        this.mode = 'bail'; this.bailT = BAIL_TIME;
        this.roll.v = Math.min(4, Math.max(0, this.roll.v * 0.45));
        this.takeoff = undefined;
        loseCombo(this.combo);
        boardUi.bailAt = performance.now();
        this.anim = 'sb-bail';
        this.told('Aj!');
        clack(0.09, 400);
        b.motor.vx *= 0.3; b.motor.vz *= 0.3;
    }

    private bailTick(b: PlayerBody, dt: number) {
        this.bailT -= dt;
        this.anim = 'sb-bail'; this.tip = 0;
        boardSound.on = true; boardSound.v = 0; boardSound.grinding = false;
        b.step(dt, { x: 0, z: 0, jump: false });
        if (this.bailT <= 0) { this.mode = 'ground'; this.anim = 'sb'; }
    }

    /** A trick's name (and the combo's worth when it has ended) for the banner. */
    private told(name: string, total = 0) {
        const now = performance.now();
        if (total) {
            if (this.run) {
                this.run.bank(total);
                boardUi.runPoints = this.run.points;
            }
            if (total >= 1500) { this.pulse = 1; accent(false); }
            boardUi.total = total; boardUi.totalAt = now; boardUi.combo = '';
            // a record only when it beats the old one (equalling it isn't)
            boardUi.record = total > boardUi.best;
            if (boardUi.record) { boardUi.best = total; saveJson(BEST_KEY, total); }
            return;
        }
        boardUi.trick = name; boardUi.trickAt = now;
        boardUi.combo = this.combo.names.join(' + ');
    }

    /** Off the board: the combo so far counts. */
    private end() {
        boardUi.grinding = false; boardUi.mult = 0; boardUi.move = '';
        const done = (this.mode === 'ground' || this.mode === 'bank') ? endCombo(this.combo) : loseCombo(this.combo);
        if (done) this.told(`Kombo ${done}`, done);
        this.finishRun();
        boardSound.on = false;
    }

    /** The aim, kept within what the board can be looking at. */
    bound(aim: number) { return boundAim(aim, this.roll.yaw); }

    /** A frame: the figure and the board drawn at feet (x, y, z). */
    frame(dt: number, x: number, y: number, z: number, yaw: number) {
        if (!this.model) return;
        const balance = this.grind?.balance ?? this.wheelie?.balance ?? 0;
        if (this.on) {
            const c = this.combo;
            if (c.special >= 1 && boardUi.special < 1) { this.pulse = 1; accent(true); }
            const spin = this.flying ? Math.floor(Math.abs(this.air.spin.degrees) / 180) * 180 : 0;
            const name = this.flying || this.input.flip ? trickName(this.kind, this.anim) : '';
            boardUi.move = spin ? (name ? spin + ' ' + name : String(spin)) : name;
            boardUi.points = c.points; boardUi.mult = c.mult; boardUi.special = c.special;
            boardUi.grinding = this.balancing; boardUi.balance = balance;
            boardUi.stance = this.reversed ? this.fakie ? 'Fakie' : 'Switch' : '';
            boardUi.airborne = this.flying; boardUi.revert = this.revertLeft > 0;
        }
        this.model.update(dt, x, y, z, yaw, { anim: this.on ? this.pose : 'walk', tip: this.on ? this.tip : 0, v: this.on ? this.roll.v : 0, balance, contact: boardSound });
    }
}

/** Every kind's numbers in one place, for the picker. */
export const PICKER = BOARD_KINDS.map((k) => ({ kind: k, ...BOARDS[k] }));

/** Rapier's QueryFilterFlags: only what never moves, and no sensors. */
const FIXED = 2 | 4 | 8;
const down = { origin: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: -1, z: 0 } };
/** The first solid surface below a point a little over the feet (a rail's top too: the board is put beside it), else the terrain. */
export function groundBelow(x: number, y: number, z: number): number {
    const t = heightAt(x, z);
    if (sim.world) {
        down.origin.x = x; down.origin.y = y + 0.3; down.origin.z = z;
        const hit = sim.world.castRay(down as never, 40, true, FIXED, GROUND_QUERY_GROUPS);
        if (hit) return y + 0.3 - hit.timeOfImpact;
    }
    return t ?? y;
}
