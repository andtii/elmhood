// The courts in town and a match on one (AGENTS.md section 45): every board with a `court` is
// drawn as it stands (build.ts) when the player is near; while we play on one (session.ts) its
// players are drawn on it in their team's kit (our own figure for the people, a shirt number of
// the computer's for the rest), with their sticks, the ball and the keepers, and the camera looks
// at it from the side, high and at an angle, following the ball (`courtView`, used by Player.tsx).
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { BoxGeometry, BufferGeometry, CircleGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, RingGeometry, SphereGeometry, Vector3, type PerspectiveCamera } from 'three';
import { lookFromSeed, type Board, type CharacterLook } from '@elmhood/protocol';
import { timed, useTimedFrame } from '../meter/timing.ts';
import { stepThrough } from '../world/slots.ts';
import { TOUCH } from '../device.ts';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { BOARDS } from '../games/boards.ts';
import { play } from '../games/state.ts';
import { lookFor } from '../games/flow.ts';
import { FB } from '../kuller/figure.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { buildCourt, courtPoint, type BuiltCourt } from './build.ts';
import { court, courtEvents, courtFrame, courtSeats } from './session.ts';
import { readPad } from './input.ts';
import { keeperX, type TeamRules } from '@elmhood/sports';
import { isTeamSport, rulesFor, sportOf, type Sport } from './sports.ts';
import type { Frame } from './frame.ts';
import { useTableRoom } from '../games/table/lazy.ts';
import type { Pitch, surface } from './pitch.ts';
import { courtSound } from './sound.ts';

/** Courts are drawn within this far (m). */
/** A court is built when the player comes within NEAR metres and let go beyond FAR: nothing ahead of time. */
const NEAR = 90, FAR = 140;
/** Within SOON of a court's board (m) a match may begin any moment: its figures and its grass are made ahead, a little a step;
 *  let go again beyond GONE. */
const SOON = 15, GONE = 40;
/** The two sides' kits: shirt, shorts, the keeper's jersey. */
export const KITS = [
    { shirt: '#d8342c', shorts: '#1c2230', keeper: '#2d3340' },
    { shirt: '#f2c230', shorts: '#1f3a8a', keeper: '#6b3fa8' },
];
/** The rings under the people's players: ours, a teammate's, an opponent's. */
const RING_ME = '#ffffff', RING_MATE = '#9be36d', RING_FOE = '#5ad1ff';
/** At most this many people in a match (football and hockey: every outfield player). */
const PEOPLE_MOST = 8;

/** Where the camera stands while we play (null: not playing); Player.tsx puts it there. */
export const courtView = { on: false, pos: new Vector3(), at: new Vector3(), fov: 50 };

/** Hands the camera to the court while a match is on; true when it did (the town figure hides). */
export function courtCam(cam: PerspectiveCamera): boolean {
    if (!courtView.on) return false;
    cam.position.copy(courtView.pos);
    cam.lookAt(courtView.at);
    if (Math.abs(cam.fov - courtView.fov) > 0.01) { cam.fov = courtView.fov; cam.updateProjectionMatrix(); }
    return true;
}

/** A ball: plain, or a football's white with dark patches round the icosahedron's corners. */
function ballGeometry(r: number, colour: string, patches: boolean): BufferGeometry {
    const g = new IcosahedronGeometry(r, patches ? 2 : 3);
    const pos = g.getAttribute('position'), col: number[] = [];
    const light = new Color(colour), dark = new Color('#1c1c1c');
    const corners = new IcosahedronGeometry(1, 0).getAttribute('position');
    const dirs: Vector3[] = [];
    for (let i = 0; i < corners.count; i++) { const v = new Vector3().fromBufferAttribute(corners, i).normalize(); if (!dirs.some((d) => d.distanceTo(v) < 1e-3)) dirs.push(v); }
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let i = 0; i < pos.count; i += 3) {
        a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
        const mid = a.add(b).add(c).normalize();
        const k = patches && dirs.some((d) => d.dot(mid) > 0.93) ? dark : light;
        for (let j = 0; j < 3; j++) col.push(k.r, k.g, k.b);
    }
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
}

/** A hockey puck: a flat black disc, a little larger than life to be seen from the camera. */
function puckGeometry(r: number, colour: string): BufferGeometry {
    const g = new CylinderGeometry(r, r, r * 0.66, 20).toNonIndexed();
    const c = new Color(colour), col: number[] = [];
    for (let i = 0; i < g.getAttribute('position').count; i++) col.push(c.r, c.g, c.b);
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    return g;
}

/** A player's look in kit: their own face and hair, the side's shirt and shorts. */
export function inKit(l: CharacterLook, t: number, keeper = false, kits: readonly { shirt: string; shorts: string; keeper?: string }[] = KITS): CharacterLook {
    const k = kits[t]!;
    return { ...l, top: keeper ? 'hoodie' : 'tshirt', jacket: (keeper && k.keeper) || k.shirt, bottom: keeper ? 'trousers' : 'shorts', trousers: k.shorts, hat: 'none', accessories: [] };
}

type Avatar = ReturnType<typeof makeKullerAvatar>;
type Figure = Avatar & { stick: Group | null; px: number; py: number; speed: number };

export const Court = component((ctx) => {
    const root = new Group();
    root.name = 'courts';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    /** A court in a hall with a roof (its board gives `camera`) is drawn unlit, as the hall's own
     *  inside is: the lamps light it evenly day and night, and the roof's shadow doesn't darken it. */
    const hallMat = new MeshBasicMaterial({ vertexColors: true });
    const built = new Map<string, BuiltCourt & { mesh: Mesh }>();
    const st = { cols: new Map<string, { vertices: Float32Array; indices: Uint32Array }>() };
    const sig = ctx.signal({ v: 0 });

    // the match's things: a group in the court's frame (x along it, z across, y up)
    const field = new Group();
    const football = useTableRoom<Pitch, ReturnType<typeof surface>>(() => import('./football.ts'), console.warn, 'Gräset kunde inte laddas');
    const floorball = useTableRoom<Pitch, ReturnType<typeof import('./innebandy.ts').room>>(() => import('./innebandy.ts'), console.warn, 'Hallen kunde inte laddas');
    const hockey = useTableRoom<Pitch, ReturnType<typeof import('./hockey.ts').room>>(() => import('./hockey.ts'), console.warn, 'Isen kunde inte laddas');
    let pitch: Pitch | null = null, view: ReturnType<typeof surface> | undefined;
    let shown: Frame | undefined;
    field.visible = false;
    root.add(field);
    const ballMat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.4 });
    const ball = new Mesh<BufferGeometry, MeshStandardMaterial>(new SphereGeometry(0.06, 14, 10), ballMat);
    let ballR = 0.06, ballLift = 0.06;
    const shadowMat = new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false });
    const shadowGeo = new CircleGeometry(1, 16).rotateX(-Math.PI / 2);
    const ballShadow = new Mesh(shadowGeo, shadowMat);
    ballShadow.scale.setScalar(0.1);
    field.add(ball, ballShadow);
    const ringGeo = new RingGeometry(0.42, 0.52, 28).rotateX(-Math.PI / 2);
    const ringMat = (c: string) => new MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false });
    const ringMe = ringMat(RING_ME), ringMate = ringMat(RING_MATE), ringFoe = ringMat(RING_FOE);
    const rings = Array.from({ length: PEOPLE_MOST }, () => { const r = new Mesh(ringGeo, ringFoe); r.visible = false; field.add(r); return r; });
    const chargeMat = new MeshBasicMaterial({ color: '#ff5a3c', transparent: true, opacity: 0.85, depthWrite: false });
    const chargeRing = new Mesh(new RingGeometry(0.53, 0.62, 28, 1, 0, Math.PI * 2).rotateX(-Math.PI / 2), chargeMat);
    chargeRing.visible = false;
    field.add(chargeRing);
    const shaftGeo = new BoxGeometry(0.03, 0.03, 1), bladeGeo = new BoxGeometry(0.2, 0.07, 0.02);
    const shaftMat = new MeshStandardMaterial({ color: '#202020', roughness: 0.6 });
    const bladeMats = KITS.map((k) => new MeshStandardMaterial({ color: k.shirt, roughness: 0.6 }));

    let figs: Figure[] = [];
    let keepers: Figure[] = [];
    let castFor = '', kitted = false, game = -1;
    ctx.onUnmounted(() => { courtEvents.on = () => {}; football(null); hockey(null); floorball(null); dropCast(); forget(); for (const b of built.values()) { b.geometry.dispose(); b.nets.geometry.dispose(); } });
    let fieldBoard: Board | null = null;
    let floor = 0;

    /** The ball for a sport, drawn a little larger than it plays, to be seen from the camera. */
    function ballFor(sp: Sport, r: TeamRules) {
        ball.geometry.dispose();
        ballR = r.ball * (sp.ball.puck ? 4.7 : sp.ball.patches ? 1.55 : 2.25);
        ball.geometry = sp.ball.puck ? puckGeometry(ballR, sp.ball.colour) : ballGeometry(ballR, sp.ball.colour, sp.ball.patches);
        ballMat.emissive.set(sp.ball.puck ? '#000000' : sp.ball.patches ? '#48483c' : '#a9b5b5');
        ballLift = sp.ball.puck ? ballR * 0.33 : ballR;
        ballShadow.scale.setScalar(ballR * 1.2);
    }

    function makeStick(t: number): Group {
        const g = new Group();
        // the shaft from the hands (in front of the hip) down to the blade at the floor ahead
        const shaft = new Mesh(shaftGeo, shaftMat);
        const top = new Vector3(0.16, 0.62, -0.12), low = new Vector3(0.05, 0.04, -0.55);
        shaft.position.copy(top).add(low).multiplyScalar(0.5);
        shaft.scale.z = top.distanceTo(low);
        shaft.lookAt(low);
        const blade = new Mesh(bladeGeo, bladeMats[t]!);
        blade.position.set(0.02, 0.04, -0.56);
        g.add(shaft, blade);
        return g;
    }

    function dropCast() {
        for (const f of [...figs, ...keepers]) { field.remove(f.group); f.dispose(); }
        figs = []; keepers = [];
        castFor = ''; kitted = false;
    }

    /** What a figure is made of. */
    type Who = { look: CharacterLook; seed: number; side?: number };
    /** The match's players, side by side, and the two keepers: `people` by place in their own looks, the computer's in seeded ones. */
    function players(rules: TeamRules, sp: Sport, people: ReadonlyMap<number, number>): { field: Who[]; keepers: Who[] } {
        const field: Who[] = [];
        for (let i = 0; i < rules.team * 2; i++) {
            const t = i < rules.team ? 0 : 1, who = people.get(i);
            const person = who !== undefined ? lookFor(who, String(who)) : null;
            const look = inKit(person ?? lookFromSeed(`${sp.kind}-${t}-${i}`), t);
            if (rules.glide) look.style = 'buzz'; // hair stays inside the helmet
            field.push({ look, seed: i * 0.13, side: rules.glide ? t : undefined });
        }
        return { field, keepers: [0, 1].map((t) => ({ look: inKit(lookFromSeed(`${sp.kind}-keeper-${t}`), t, true), seed: 0.7 + t * 0.1 })) };
    }

    // the figures made ahead of a match, by what they are made of; `soon`: the board they are for
    const ready = new Map<string, Avatar>();
    let soon = '', lookIn = 0, turf: typeof import('./football.ts') | null = null;
    const nameOf = (w: Who) => JSON.stringify([w.look, w.seed, w.side]);
    const make = (w: Who) => makeKullerAvatar(w.look, undefined, w.seed, false, undefined, w.side);
    const figure = (w: Who): Avatar => { const k = nameOf(w), a = ready.get(k); ready.delete(k); return a ?? make(w); };
    /** Lets go of them; `grass`: of its picture too (a match that begins takes that itself, when its view has loaded). */
    function forget(grass = true) {
        soon = '';
        for (const a of ready.values()) a.dispose();
        ready.clear();
        if (grass) turf?.forgetGrass();
    }
    /** Makes what a match at `b` begins with, for one who plays it alone (a person more is made as it begins). */
    function getReady(b: Board) {
        forget();
        soon = b.id;
        const rules = rulesFor(b), sp = sportOf(b.kind), all = players(rules, sp, new Map([[0, play.myId]]));
        const over = () => soon !== b.id || court.on, run = (f: () => void) => timed('court', f);
        const oops = (e: unknown) => { console.warn(e); };
        stepThrough((function* () {
            for (const w of [...all.field, ...all.keepers]) { const k = nameOf(w); if (!ready.has(k)) ready.set(k, make(w)); yield; }
        })(), over, run).catch(oops);
        if (rules.football) void import('./football.ts').then((m) => { turf = m; return over() ? false : stepThrough(m.grassAhead(), over, run); }).catch(oops);
    }

    /** The figures for a match: people in their own looks, the computer's in seeded ones. */
    function cast(rules: TeamRules, game: number, sp: Sport) {
        // the people by the player they start on: seat s plays side s % 2, its (s / 2)th player
        // (team.ts `faceOff`)
        const people = new Map<number, number>();
        courtSeats.who.forEach((id, s) => { if (id) people.set((s % 2) * rules.team + Math.floor(s / 2) % rules.team, id); });
        if (![...people.values()].includes(play.myId) && !people.has(court.seat * rules.team)) people.set(court.seat * rules.team, play.myId);
        const key = `${game}:${[...people].join(';')}`;
        if (key === castFor) return;
        dropCast();
        castFor = key;
        const all = players(rules, sp, people);
        all.field.forEach((w, i) => {
            const a = figure(w), stick = sp.stick ? makeStick(i < rules.team ? 0 : 1) : null;
            if (stick) a.group.add(stick);
            field.add(a.group);
            figs.push({ ...a, stick, px: NaN, py: NaN, speed: 0 });
        });
        all.keepers.forEach((w, t) => {
            const a = figure(w);
            field.add(a.group);
            keepers.push({ ...a, stick: null, px: keeperX(rules, t), py: 0, speed: 0 });
        });
    }

    /** The hall's own sticks and pads on the figures, once the hall has come. */
    function kit(hall: NonNullable<ReturnType<typeof floorball>>) {
        if (kitted) return;
        kitted = true;
        for (const f of figs) {
            f.stick?.removeFromParent();
            f.stick = new Group();
            f.stick.add(hall.kit(false));
            f.group.add(f.stick);
        }
        for (const k of keepers) k.group.add(hall.kit(true));
    }

    /** Puts a figure at its spot. On skates (`skate`) it strides long and slow and glides: with alternating pushes. */
    function place(f: Figure, x: number, y: number, face: number, dt: number, skate = false) {
        if (Number.isNaN(f.px)) { f.px = x; f.py = y; } // just made: it hasn't moved
        const d = Math.hypot(x - f.px, y - f.py);
        const v = dt > 0 ? Math.min(12, d / dt) : 0;
        f.speed += (v - f.speed) * Math.min(1, dt * 10);
        f.px = x; f.py = y;
        f.group.position.set(x, 0, y);
        f.group.rotation.y = -face - Math.PI / 2;
        if (skate) { f.update(dt, f.speed, 'skate', 0); return; }
        const anim = f.speed > 3.2 ? 'run' : f.speed > 0.3 ? 'walk' : 'idle';
        f.update(dt, f.speed, anim, 0);
    }

    courtEvents.on = (events, seat) => {
        if (shown) view?.events(events, shown);
        courtSound(events, seat, view?.boot);
    };

    const camPos = new Vector3(), camAt = new Vector3();
    let camX = 0, camY = 0, camInit = false;

    useTimedFrame('court', (_s, dt) => {
        // the courts near the player
        const playing = court.on ? fieldBoard?.id : undefined;   // the court of the match I play stays
        for (const b of BOARDS) {
            const c = b.court;
            if (!c || !isTeamSport(b.kind)) continue;
            const d = Math.hypot(c.x - me.position.x, c.z - me.position.z);
            const has = built.get(b.id);
            if (has) {
                if (d > FAR && playing !== b.id) {
                    root.remove(has.mesh, has.nets);
                    has.geometry.dispose(); has.nets.geometry.dispose();
                    built.delete(b.id); st.cols.delete(b.id); sig.v++;
                }
                continue;
            }
            if (d > NEAR && playing !== b.id) continue;
            const r = rulesFor(b), sp = sportOf(b.kind);
            const hs: number[] = [];
            for (const [x, y] of [[0, 0], [r.len / 2, r.wid / 2], [-r.len / 2, r.wid / 2], [r.len / 2, -r.wid / 2], [-r.len / 2, -r.wid / 2]] as const) {
                const p = courtPoint(c, x * 1.05, y * 1.1);
                const h = heightAt(p.x, p.z);
                if (h == null) { hs.length = 0; break; }
                hs.push(h);
            }
            if (!hs.length) continue;
            const bc = buildCourt(c, r, sp, c.y ?? Math.max(...hs) + 0.04, Math.min(...hs));
            const mesh = new Mesh(bc.geometry, c.camera ? hallMat : mat);
            mesh.receiveShadow = !c.camera;
            root.add(mesh, bc.nets);
            built.set(b.id, { ...bc, mesh });
            st.cols.set(b.id, bc.collider);
            sig.v++;
        }

        const now = performance.now();
        const live = courtFrame(Math.min(dt, 0.1), now);
        if (!live) {
            if (field.visible) { field.visible = false; dropCast(); football(null); hockey(null); view = floorball(null); pitch = null; }
            courtView.on = false; camInit = false;
            lookIn -= dt;
            if (lookIn > 0) return;
            lookIn = 0.3;
            const far = (b: Board) => Math.hypot(b.x - me.position.x, b.z - me.position.z);
            const by = BOARDS.find((b) => b.court && isTeamSport(b.kind) && far(b) < SOON);
            if (by && by.id !== soon) getReady(by);
            else if (soon && !by && far(BOARDS.find((b) => b.id === soon)!) > GONE) forget();
            return;
        }
        const { frame, rules, board } = live;
        if (import.meta.env.DEV) (window as unknown as { __court: { drawn: unknown } }).__court.drawn = frame;
        const c = board.court!, sp = sportOf(board.kind);
        if (fieldBoard !== board) {
            fieldBoard = board;
            ballFor(sp, rules);
            const bc = built.get(board.id);
            floor = bc?.floor ?? c.y ?? (heightAt(c.x, c.z) ?? 0) + 0.04;
            field.position.set(c.x, floor, c.z);
            field.rotation.y = c.yaw;
        }
        const g = play.games.find((q) => q.players.includes(play.myId) && q.board === board.id);
        const bc = built.get(board.id);
        if (!bc) pitch = null;
        else if (pitch?.mesh !== bc.mesh) pitch = { ...bc, field, court: c };
        const grass = football(rules.football ? pitch : null);
        const gym = floorball(rules.floorball ? pitch : null);
        const ice = hockey(rules.glide ? pitch : null);
        const hall = gym ?? ice;
        view = grass ?? hall;
        shown = frame;
        // (over, the match is on no list, but its figures stay)
        if (g) game = g.id;
        cast(rules, game, sp);
        if (hall) kit(hall);
        // the next match has its own made ready, when this one is over
        if (soon) forget(false);
        field.visible = true;

        frame.p.forEach((p, i) => {
            const f = figs[i];
            if (!f) return;
            place(f, p.x, p.y, p.face, dt, !!rules.glide);
            if (grass) {
                const wind = Math.max(0, p.charge), kick = grass.fx.swing(i);
                f.group.rotation.x = p.stun ? .4 : wind * .16 - kick * .2;
                f.bones[FB.legR]!.rotation.x += kick * 1.35 - wind * .82;
                f.bones[FB.handL]!.position.x -= wind * .17;
            }
            if (f.stick) {
                // the stick swings back while a shot is wound up, and drops when stumbling
                if (hall) {
                    hall.shadow(i, p.x, p.y);
                    const pull = Math.max(0, p.charge), sweep = hall.fx.swing(i);
                    f.stick.rotation.x = sweep * .36;
                    f.stick.rotation.y = pull * .4 - sweep * .55;
                    f.stick.position.z = pull * .2;
                    f.bones[FB.handR]!.position.z += pull * .16 - sweep * .3;
                } else f.stick.rotation.x = p.charge >= 0 ? -0.4 - p.charge * 1.1 : p.stun ? 0.5 : 0;
            }
        });
        keepers.forEach((k, t) => place(k, keeperX(rules, t), frame.keepers[t]!, t === 0 ? 0 : Math.PI, dt));

        if (view) {
            view.ripple(dt);
            if (ice) {
                ball.rotation.set(0, 0, 0);
                ice.skid(frame, frame.ctl[courtSeats.mine] ?? -1, dt);
            } else {
                ball.rotation.z -= frame.ball.vx * dt / ballR;
                ball.rotation.x += frame.ball.vy * dt / ballR;
            }
            keepers.forEach((f, t) => {
                view!.fx.keeper(t, f.group);
                if (hall) {
                    hall.shadow(figs.length + t, f.group.position.x, f.group.position.z);
                    f.bones[FB.legL]!.rotation.x = f.bones[FB.legR]!.rotation.x = -1.35;
                    f.bones[FB.handL]!.position.x -= .16;
                    f.bones[FB.handR]!.position.x += .16;
                }
            });
        }
        ball.position.set(frame.ball.x, ballLift + frame.ball.h, frame.ball.y);
        ballShadow.position.set(frame.ball.x, 0.012, frame.ball.y);
        ballShadow.visible = frame.ball.h < 2;

        // a ring under each person's player: ours white, our teammates' green, the others' blue; the
        // wind-up round ours
        ringMe.color.set(ice ? '#ec2847' : RING_ME);
        const seats = [courtSeats.mine];
        frame.on.forEach((on, k) => { if (on && k !== courtSeats.mine) seats.push(k); });
        for (let r = 0; r < rings.length; r++) {
            const ring = rings[r]!, seat = seats[r] ?? -1;
            const i = seat >= 0 ? frame.ctl[seat] ?? -1 : -1;
            const p = i >= 0 ? frame.p[i] : undefined;
            ring.visible = !!p;
            if (!p) continue;
            ring.material = r === 0 ? ringMe : seat % 2 === court.seat ? ringMate : ringFoe;
            ring.position.set(p.x, 0.015, p.y);
        }
        const mine = frame.p[frame.ctl[courtSeats.mine] ?? -1];
        chargeRing.visible = !!mine && mine.charge >= 0;
        if (mine && mine.charge >= 0) { chargeRing.position.set(mine.x, 0.016, mine.y); chargeRing.scale.setScalar(1 + mine.charge * 0.5); }

        // the camera: on the court's +y side, high, following the ball along the court (and on a
        // large pitch across it too, closer in)
        const big = rules.wid > 12;
        let lead = 0;
        if (view) {
            const pad = readPad();
            const direction = Math.hypot(pad.mx, pad.my) > .3 ? Math.atan2(pad.my, pad.mx) : mine?.face ?? 0;
            lead = view.fx.update(frame, rules, frame.ctl[courtSeats.mine] ?? -1, direction, dt);
        }
        const narrow = Math.min(1, Math.max(0, 1.5 - innerWidth / innerHeight));
        const limit = gym ? 3 + narrow * 3 : rules.len * (ice ? .32 + narrow * .1 : big ? .38 : .32);
        const follow = ice ? .76 + narrow * .17 : gym ? (gym.fx.reduced ? narrow * .8 : .32 + narrow * .48) : .8;
        const aimX = frame.ball.x * follow + lead * frame.ball.vx * (gym ? .35 : 1);
        const targetX = Math.max(-limit, Math.min(limit, aimX));
        const across = rules.wid * (view ? .36 : .25);
        // On tall touch screens keep the whole width of the ice between
        // the scoreboard and the thumb buttons. Follow rushes lengthwise.
        const touchIce = ice && TOUCH && innerHeight >= 700;
        const targetY = touchIce ? rules.wid / 6 : big ? Math.max(-across, Math.min(across, frame.ball.y * (view ? .69 : .5) + lead * frame.ball.vy)) : 0.6;
        const k = camInit ? Math.min(1, dt * 3) : 1;
        camX += (targetX - camX) * k; camY += (targetY - camY) * k;
        camInit = true;
        // a full ice rink: a little farther back and higher, to see the play behind the nets
        const rink = rules.len > 45 ? 3 : 0;
        let back = big ? camY + 13 + rink : rules.wid / 2 + Math.max(6.5, rules.len * 0.42), up = big ? 12 + rink : Math.max(7, rules.len * 0.45);
        if (touchIce) {
            up = rules.wid;
            back = camY + rules.wid * .82;
        } else if (view) {
            // Keep the near touchline and a second passing option on narrow screens.
            up += narrow * 6 + (ice ? 3 : gym ? 2 : 0);
            back += narrow * 5 - 2;
        }
        // In a hall stay under its roof and inside its wall.
        const room = ice ? undefined : c.camera;
        if (room) { back = Math.min(back, room.back); up = Math.min(up, room.up); }
        const p = courtPoint(c, camX, back), a = courtPoint(c, camX, camY);
        camPos.set(p.x, floor + up, p.z);
        camAt.set(a.x, floor, a.z);
        courtView.pos.copy(camPos); courtView.at.copy(camAt); courtView.on = true;
        courtView.fov = (big ? 55 : 50) + (room ? 12 : 0);
    });

    return () => (
        <group>
            <primitive object={root} />
            {sig.v >= 0 && [...st.cols.values()].map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});
