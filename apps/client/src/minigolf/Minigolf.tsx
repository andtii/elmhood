// Bangolf (section 40): the courses tiles declare (town/tiles/<id>/minigolf.ts), drawn when their
// tile has loaded; the stairs down and up; a round of 18 holes, alone or up to four together (a
// game at a board: the server keeps the turns and strokes, server/src/minigolf.velt).
// The putt is worked
// out whole by sim.ts on the shared clock, so the moving things it meets are where everybody sees
// them, and every player of the round rolls the same putt from the card.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { useThree } from '@sigx/three';
import { BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, SphereGeometry, type WebGLRenderer, type Scene } from 'three';
import { letGo, NEAR } from './away.ts';
import { lane } from './lane.ts';
import type { table } from './view.ts';
import { dress, lookOf, type Dressed, type Look } from './look.ts';
import { playing, type Playing } from './tempo.ts';
import { ANSWER, heard } from '../games/heard.ts';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../net/clock.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import type { Course } from './course.ts';
import { coursesByTile } from './places.ts';
import { HOLES } from './holes.ts';
import { BALL_R, V_MAX, floorAt, lieHeight, putting, speedOf, type Putt, type Sample, type Shot } from './sim.ts';
import { HoleFrame, laneSolid } from './build.ts';
import { type MoverView } from './deco.ts';

import { buildEntrance, buildRoom, ROWS } from './room.ts';
import { Labels } from './labels.ts';
import { ballColour, courseOf, meOnCard, mini, miniCard, miniCards, miniPick, controls, personalBest, miniMove, miniPress, miniSummer, MOST, myMiniCard, scoreWord, sendMini } from './store.ts';
import { MINI_CELLAR, MINI_SUMMER, type MiniCard, type MiniPlayer } from '@elmhood/protocol';
import type { Summer } from './sommar/game.ts';
import { myGame, play } from '../games/state.ts';
import { BOARDS } from '../games/boards.ts';
import { sendGame } from '../net/net.ts';
import { openLobby } from '../games/GameLobby.tsx';
import { pressGame } from '../games/flow.ts';
import { sounds, soundOf } from './sound.ts';
import { watched } from '../version/watch.ts';
const DOOR_REACH = 1.6, COUNTER_REACH = 2.6;
/** (no ball: the hall is only looked at) */
const STILL: Sample = { t: 0, x: 0, y: -9, z: 0, hidden: true };
const clockNow = () => (serverNow() / 1000) % 86400;

type Built = { id: string; course: Course; frames: HoleFrame[]; views: MoverView[]; lanes: Group; dressed: { d: Dressed; f: HoleFrame }[]; objs: Object3D[]; geos: BufferGeometry[] };

export const Minigolf = component((ctx) => {
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'bangolf';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const roomMat = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    const geos: BufferGeometry[] = [];
    let gone = false;
    /** the courses the loaded tiles have told of, kept after their tiles go (plain data) */
    const found = new Map<string, Course>();
    const cols: { vertices: Float32Array; indices: Uint32Array }[] = [];
    const seen = new Set<string>();
    let built: Built | null = null;

    const three = useThree();
    let view: ReturnType<typeof table> | undefined, make: typeof table | undefined, loading = false;
    // Keep a world ball in the hall as the play view loads.
    const ballGeo = new SphereGeometry(BALL_R, 14, 10), ballMat = new MeshStandardMaterial({ color: '#ff5aa5', roughness: 0.35 });
    const ball = new Mesh(ballGeo, ballMat);
    ball.visible = false;
    root.add(ball);

    function build(id: string, course: Course) {
        // the room and the way down to it by themselves: the lanes are drawn only for somebody in there
        const m = new MeshBuilder(), floors = new MeshBuilder(), solid = new MeshBuilder(), labels = new Labels(), signs = new Labels();
        const lanes = new Group(), dressed: Built['dressed'] = [];
        const objs: Object3D[] = [], own: BufferGeometry[] = [];
        const room = buildRoom(solid, course, labels);
        buildEntrance(m, solid, course, labels);
        const places = [...course.holes].sort((a, b) => a.n - b.n), frames: HoleFrame[] = [], views: MoverView[] = [];
        places.forEach((p, i) => {
            const h = HOLES[i];
            if (!h) return;
            laneSolid(solid, h, p);
            if (h.decks) { frames.push(new HoleFrame(p)); return; }
            const part = lane(floors, h, p, signs, mat);
            frames.push(part.frame);
            views.push(...part.views);
        });
        cols.length = 0;
        cols.push(solid.trimesh());
        const geo = m.geometry();
        own.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = true;
        objs.push(mesh);
        /** What is drawn of some lanes: their floors in one mesh, their signs in another. */
        const lay = (b: MeshBuilder, l: Labels) => {
            const g = b.geometry(), s = l.mesh();
            own.push(g);
            lanes.add(new Mesh(g, mat));
            if (s) { lanes.add(s); own.push(s.geometry); }
        };
        lay(floors, signs);
        if (room) for (const g of [room.lit, room.glow]) { own.push(g); objs.push(new Mesh(g, roomMat)); }
        const boards = labels.mesh();
        if (boards) { objs.push(boards); own.push(boards.geometry); }
        for (const v of views) lanes.add(v.object);
        objs.push(lanes);
        root.add(...objs);
        // the holes made anew, once their looks are here (nobody waits for them: one comes down the stairs first)
        const anew = places.filter((p) => HOLES[p.n - 1]?.decks);
        if (anew.length) void Promise.all(anew.map((p) => watched(() => lookOf(p.n))())).then((looks) => {
            if (gone || built?.objs !== objs) return;
            const b = new MeshBuilder(), l = new Labels();
            anew.forEach((p, i) => {
                const at = looks[i];
                if (!at) return;
                const d = dress(HOLES[p.n - 1]!, at, b, l, p, true), f = new HoleFrame(p);
                d.object.position.set(p.x, f.y0, p.z);
                d.object.rotation.y = p.yaw;
                lanes.add(d.object);
                dressed.push({ d, f });
            });
            lay(b, l);
        });
        // lights: a grid under the ceiling, one over the stair house's door
        const r = course.room;
        if (r) {
            const c = Math.cos(r.angle), s = Math.sin(r.angle), list = [];
            for (let u = r.u0 + 2.5; u < r.u1; u += 5) for (const v of ROWS) list.push({ x: r.cx + u * c - v * s, z: r.cz + u * s + v * c, y: r.ceilingY - 0.2, r: 7, k: 0.8 });
            addLamps(`bangolf-${id}`, list);
        }
        if (course.entrance) addLamps(`bangolf-${id}-door`, [{ x: course.entrance.x - Math.sin(course.entrance.yaw) * 0.6, z: course.entrance.z - Math.cos(course.entrance.yaw) * 0.6, y: course.entrance.y + 2.3, r: 6, k: 0.7 }]);
        built = { id, course, frames, views, lanes, dressed, objs, geos: own };
        st.v++;
    }

    /** Let the hall go: its meshes, colliders, lamps and moving things. */
    function drop() {
        if (!built) return;
        const b = built;
        built = null;
        root.remove(...b.objs);
        b.views.forEach((v) => v.dispose());
        b.dressed.forEach(({ d }) => d.dispose());
        b.geos.forEach((g) => g.dispose());
        removeLamps(`bangolf-${b.id}`); removeLamps(`bangolf-${b.id}-door`);
        cols.length = 0;
        mini.prompt = '';               // (its counter's: jumped away from it, nobody looks again)
        st.v++;
    }

    /** How far the player is from a course: its counter, or its hall's middle. */
    const farFrom = (c: Course, x: number, z: number) => Math.min(Math.hypot(x - c.start.x, z - c.start.z), c.room ? Math.hypot(x - c.room.cx, z - c.room.cz) : Infinity);

    // a round: the server's card (a game at a board) says whose turn, which hole and where each
    // ball lies; a putt rolls on every player's screen from the same lie, aim, speed and clock
    let putted: Playing | null = null, shotMine = false, struckAs = -1, shotBy = -1, shotHole = -1, seenShot = '';
    /** where the last putt stopped, shown until the card moves on (its `v` then), or no answer comes: the server didn't take it */
    let rest: { x: number; y: number; s: number; v: number; until: number } | null = null;
    /** how far the hole's clock is behind everybody's (s): a putt played back slowly, or another's that came late */
    let lag = 0;
    const holeClock = () => (clockNow() - lag + 86400) % 86400;
    /** the looks fetched so far (null: a hole of the first course has none) */
    const looks = new Map<number, Look | null>();
    const fetchLook = (k: number) => { if (k < 0 || k >= HOLES.length || asked.has(k)) return; asked.add(k); void watched(() => lookOf(k + 1))().catch(() => null).then((l) => looks.set(k, l)); };
    const asked = new Set<number>();
    let inCup = false, shownHole = -1, shownTurn = -1, shownOver = -1, downFor = -1;
    // back on a new connection, and the card has no putt of mine rolling: it is putted again from where
    // the card says the ball lies (a new server numbers its games anew, so its results are new too)
    miniCards.back = (c) => {
        shownOver = -1;
        summer?.back(c);
        if (c.shot?.id === play.myId) return;
        putted = null; shotMine = false; rest = null; mini.rolling = false;
    };
    const note = (text: string, s = 2.2) => { mini.note = text; mini.noteUntil = performance.now() + s * 1000; };
    const nameIn = (c: MiniCard, id: number) => (id === play.myId ? 'Du' : c.players.find((p) => p.id === id)?.name ?? '…');
    type Lie = { x: number; y: number; s: number; lost: boolean };
    /** Where player `p`'s ball lies on hole `k`: the tee before the first putt, and where this hole has no floor
     *  under it any more (`lost`: it was made anew under the round). */
    const lieOf = (p: MiniPlayer, k: number): Lie => {
        const h = HOLES[k]!, first = (p.strokes[k] ?? 0) <= 0, s = p.s ?? 0;
        if (!first && floorAt(h, p.x, p.y, s)) return { x: p.x, y: p.y, s, lost: false };
        return { x: h.tee[0], y: h.tee[1], s: 0, lost: !first };
    };
    const ballAt = (k: number, l: { x: number; y: number; s: number }): Sample => ({ t: 0, x: l.x, y: l.y, z: lieHeight(HOLES[k]!, l.x, l.y, l.s), hidden: false });
    /** Plays a putt back, slowly through its big moment unless one wants less motion or looks from above. */
    const roll = (k: number, s: Putt, start: number) => {
        const p0 = s.shot.path[0]!;
        putted = playing(s, start, mini.survey || matchMedia('(prefers-reduced-motion: reduce)').matches ? [] : looks.get(k)?.slow, looks.get(k)?.stay);
        view?.event('hit', p0.x, p0.y, p0.z);
    };
    const board = () => BOARDS.find((b) => b.kind === 'minigolf') ?? null;
    const quit = () => { if (myGame()?.kind === 'minigolf') sendGame('leave'); };

    /** Putt from `lie` on hole `k`: rolls here at once, and goes to the server. By the hole's clock, as one sees it. */
    const putt = (k: number, lie: Lie, aim: number, v: number) => {
        const t = holeClock();
        roll(k, putting(HOLES[k]!, lie.x, lie.y, aim, v, t, lie.s), performance.now());
        shotMine = true; shotBy = struckAs = play.myId; shotHole = k; rest = null;
        mini.rolling = true; mini.ready = false;
        sendMini({ type: 'minigolf', action: 'hit', x: lie.x, y: lie.y, aim, v, t, holed: false, water: false, s: lie.s, ...(lie.lost && { lost: true }) });
    };
    const hit = (p: number) => {
        const c = myMiniCard(), meP = c && meOnCard(c);
        if (!c || !meP) return;
        putt(c.hole, lieOf(meP, c.hole), controls.aim, speedOf(p));
        mini.previous = p;
        sounds.putt(p);
    };
    /** Dev: play my hole by the solver (for checks, never in a build). */
    const autoHole = async () => {
        const c0 = myMiniCard();
        if (!c0 || c0.turn !== play.myId) return false;
        const { solve } = await watched(() => import('./solve.ts'))();
        const k = c0.hole, h = HOLES[k]!, sol = solve(h, holeClock(), h.par + 2);
        if (!sol) return false;
        for (const st of sol.strokes) {
            while (holeClock() < st.t) await new Promise((r) => setTimeout(r, 5));
            putt(k, { x: st.x, y: st.y, s: st.s ?? 0, lost: false }, st.aim, st.v);
            sounds.putt(0.5);
            while (putted || rest) await new Promise((r) => setTimeout(r, 20));
            await new Promise((r) => setTimeout(r, 400));   // the card after the report
            const now = myMiniCard();
            if (!now || now.hole !== k || meOnCard(now)?.done) return true;
        }
        return false;
    };
    if (import.meta.env.DEV) (window as unknown as { __minigolf: unknown }).__minigolf = { mini, miniCard, get built() { return built; }, get summer() { return summer; }, solo: () => pressGame('minigolf', 'solo', board()), quit, move: (x: number, y: number, z: number, yaw: number) => { miniMove.to = { x, y, z, yaw }; }, hit: (p: number) => hit(p), auto: () => autoHole() };

    /** Whose putt it is that rolls on hole `k`, for a line about it, and how many strokes they have there. */
    const putter = (c: MiniCard | null, k: number) => ({ n: c?.players.find((p) => p.id === shotBy)?.strokes[k] ?? 0, who: shotBy === play.myId ? '' : `${c ? nameIn(c, shotBy) : ''}: ` });
    /** The ball is in the cup: said and heard at once, though the hole may stay a while. */
    const holed = (c: MiniCard | null, k: number) => { const { n, who } = putter(c, k); note(who + scoreWord(n, HOLES[k]!.par), 2.6); sounds.fanfare(n === 1); inCup = true; };
    /** The putt rolling has come to its end: who putted reports it; everyone hears and sees it. */
    const finish = (s: Shot, c: MiniCard | null) => {
        const k = shotHole, h = HOLES[k]!;
        mini.rolling = false;
        if (shotMine) struckAs = play.myId;
        if (shotMine) sendMini({ type: 'minigolf', action: 'rest', x: s.x, y: s.y, aim: 0, v: 0, t: 0, holed: s.holed, water: s.water, s: s.s });
        const { n, who } = putter(c, k);
        if (s.holed) { /* `holed` has said it */ }
        else if (s.water) { const wet = s.events.at(-1)?.k === 'splash' ? 'Plask!' : 'Över kanten!'; note(shotBy === play.myId ? `${wet} +1 slag, tillbaka dit du slog` : `${who}${wet} +1 slag`, 2.2); }
        else if (Math.hypot(s.x-h.cup[0],s.y-h.cup[1])<.24 && n < MOST) {
            note(who+'Så nära!',1.4);
            sounds.near();
        }
        else if (n + 1 > MOST && shotBy === play.myId) note(`${MOST} slag: bollen plockas upp`, 2.4);
        // shown where it stopped until the card says so: by whoever putted, or while the card still has the putt rolling
        rest = s.water || s.holed || !(shotMine || c?.shot) ? null : { x: s.x, y: s.y, s: s.s, v: c?.v ?? -1, until: performance.now() + ANSWER };
        putted = null; shotMine = false;
    };
    // the summer course: its own picture over the town's, which isn't drawn meanwhile
    let summer: Summer | null = null, away = false, leftRound = -1;
    /** There: alone, or (`round`) to play game `round` of the server's. */
    const toSummer = (round = -1) => {
        if (away) return;
        away = true;
        const gl = three.gl!, render = gl.render;
        const still: typeof render = (scene, camera) => { if (scene !== three.scene) render.call(gl, scene, camera); };
        gl.render = still;
        const leave = () => { leftRound = round; quit(); }, others = () => { miniPick.course = MINI_SUMMER; const b = board(); if (b) openLobby('minigolf', b.id); };
        const back = () => { summer = null; away = false; if (gl.render === still) gl.render = render; };
        void watched(() => import('./sommar/game.ts'))().then((m) => { if (gone) back(); else summer = m.openSummer(back, round >= 0 ? { round: true, leave } : { others }); }, () => { if (round >= 0) leave(); back(); });
    };
    let lookIn = 0, black = 0, fade: { to: { x: number; y: number; z: number; yaw: number }; half: boolean } | null = null, passage = -1;
    useTimedFrame('bangolf', (_, dt) => {
        for (const [id, fn] of coursesByTile) {
            if (seen.has(id) || !tileData.has(id)) continue;
            seen.add(id);
            const c = fn(tileData.get(id) as GenTile);
            if (c) found.set(id, c);
        }
        if (!built) {
            for (const [id, c] of found) if (farFrom(c, me.position.x, me.position.z) < NEAR) { build(id, c); break; }
        } else if (letGo(farFrom(built.course, me.position.x, me.position.z), { inside: mini.inside, round: myGame()?.kind === 'minigolf', playing: mini.playing })) drop();
        if (!built) return;
        const { course } = built, t = clockNow(), now = performance.now();
        const px = me.position.x, py = me.position.y, pz = me.position.z;
        const r = course.room;
        let inside = false;
        if (r) {
            const dx = px - r.cx, dz = pz - r.cz, c = Math.cos(r.angle), s = Math.sin(r.angle), u = dx * c + dz * s, v = -dx * s + dz * c;
            inside = u > r.u0 && u < r.u1 && v > r.v0 && v < r.v1 && py > r.floorY - 1 && py < r.ceilingY + 0.5;
        }
        if (mini.inside !== inside) mini.inside = inside;
        // the moving things: only while someone (we) can see them
        if (!view && (inside || Math.hypot(px - course.holes[0]!.x, pz - course.holes[0]!.z) < 60)) {
            for (const v of built.views) v.update(t);
            for (const { d, f } of built.dressed) { d.object.visible = Math.hypot(px - f.p.x, pz - f.p.z) < 14; if (d.object.visible) d.update(STILL, -1, t, dt); }
        }
        built.lanes.visible = inside && !view;

        // the stairs: a fade to black, the move, the fade back
        if (fade) {
            black = Math.min(1, black + dt / 0.35);
            if (black >= 1 && !fade.half) { miniMove.to = fade.to; fade.half = true; }
            if (fade.half && !miniMove.to) { fade = null; }
        } else if (black > 0) black = Math.max(0, black - dt / 0.4);
        if (Math.abs(mini.black - black) > 0.01 || (black === 0 && mini.black !== 0)) mini.black = black;

        lookIn -= dt;
        if (lookIn <= 0) {
            lookIn = 0.15;
            passage = course.passages.findIndex((p) => Math.hypot(px - p.x, pz - p.z) < DOOR_REACH && Math.abs(py - p.y) < 1.6);
            const atCounter = Math.hypot(px - course.start.x, pz - course.start.z) < COUNTER_REACH && Math.abs(py - course.start.y) < 1.6;
            const p = fade ? '' : passage >= 0 ? (course.passages[passage]!.y > course.start.y + 1 ? 'down' : 'up') : atCounter && !myGame() && board() ? 'start' : '';
            if (mini.prompt !== p) { mini.prompt = p; if (p === 'down') void import('./sommar/game.ts').then((m) => { m.prepare(); }, () => {}); }
        }
        if (miniPress.pressed) {
            miniPress.pressed = false;
            if (mini.prompt === 'down' || mini.prompt === 'up') { const p = course.passages[passage]; if (p) { fade = { to: p.to, half: false }; mini.prompt = ''; } }
            else if (mini.prompt === 'start') { miniPick.course = MINI_CELLAR; const b = board(); if (b) openLobby('minigolf', b.id); }   // (its counter: its own course)
        }
        if (miniSummer.pressed) { miniSummer.pressed = false; if (mini.prompt === 'down') toSummer(); }

        const g = myGame(), mg = g?.kind === 'minigolf' ? g : null, c = mg ? myMiniCard() : null;
        // a round on the summer course is played over there, from its countdown until one has seen its end
        const onIsland = mg?.mode === MINI_SUMMER || courseOf(c) === MINI_SUMMER;
        if (!mg) leftRound = -1;
        if (mg && onIsland && (mg.phase === 'counting' || mg.phase === 'playing') && !c?.over && leftRound !== mg.id) {
            if (!away) toSummer(mg.id); else if (summer && !summer.round) summer.close();
        }
        // a round begins (or I joined one): down the stairs, once
        if (mg && !onIsland && (mg.phase === 'counting' || mg.phase === 'playing') && downFor !== mg.id && !fade && !inside && Math.hypot(px - course.start.x, pz - course.start.z) < 80) {
            downFor = mg.id;
            const p = course.passages.find((q) => q.y > course.start.y + 1);
            if (p) fade = { to: p.to, half: false };
        }
        const live = !!mg && !onIsland && mg.phase === 'playing' && !!c && !c.over;
        const meP = c ? meOnCard(c) : null;
        if (mini.playing !== (live && !!meP)) mini.playing = live && !!meP;
        if (c && c.over && shownOver !== c.game && meP && !away) {
            shownOver = c.game;
            mini.best = personalBest(c.players.length === 1 && meP.done ? meP.strokes : undefined, courseOf(c));
            mini.card = true; mini.ready = false;
            sounds.fanfare(c.winners.includes(play.myId));
        }
        if (!live || !c) {
            if (putted) { putted = null; shotMine = false; mini.rolling = false; }
            ball.visible = false;
            mini.ready = false;
            if(view) {
                view.dispose();
                mini.note = "";
                view = undefined;
                shownTurn = shownHole = -1;
            }
            if (mini.note && now > mini.noteUntil) mini.note = '';
            return;
        }
        if (!make && !loading) {
            loading = true;
            mini.survey = matchMedia('(prefers-reduced-motion: reduce)').matches;
            mini.best = personalBest();
            void watched(() => import('./view.ts'))().then(module => { make = module.table; });
        }
        // the hole shown: a putt still rolling keeps its own (the card may have moved on to the next)
        const k = putted ? shotHole : c.hole, h = HOLES[k]!, f = built.frames[k]!;
        fetchLook(k);
        if (make && view?.hole !== h && looks.has(k)) {
            view?.dispose();
            view = make(three.gl as WebGLRenderer, three.scene as Scene, h, looks.get(k));
            fetchLook(k + 1);
            sounds.warm();
            mini.previous = 0;
            mini.card = false;
        }
        if (k !== shownHole) {
            shownHole = k; mini.hole = k; inCup = false; rest = null;

        }
        if (!putted && c.turn !== shownTurn) {
            shownTurn = c.turn; inCup = false;
            if (c.players.length > 1 && c.turn >= 0) setTimeout(() => { if (!mini.note) note(c.turn === play.myId ? 'Din tur!' : `${nameIn(c, c.turn)}s tur`, 2); }, 1200);
        }
        if (meP) { const s = meP.strokes; if (s.length !== mini.strokes.length || s.some((n, i) => n !== mini.strokes[i])) mini.strokes = [...s]; }
        const turnName = c.turn === play.myId ? '' : nameIn(c, c.turn);
        if (mini.turnName !== turnName) mini.turnName = turnName;
        // another player's putt: roll it here too; and mine, when its end never got to the server
        if (c.shot) {
            const news = heard(c.game, c.shot, play.myId, { rolling: shotMine, as: struckAs }, seenShot);
            if (news.key !== seenShot) {
                seenShot = news.key;
                if (news.roll) {
                    roll(c.hole, putting(HOLES[c.hole]!, c.shot.x, c.shot.y, c.shot.aim, c.shot.v, c.shot.t, c.shot.s ?? 0), now - Math.max(0, serverNow() - c.shot.at));
                    shotMine = news.mine;
                    if (news.mine) struckAs = play.myId;
                    mini.rolling = true;
                    sounds.putt(c.shot.v / V_MAX);
                    shotBy = c.shot.id; shotHole = c.hole; rest = null;
                }
            }
        }
        if (rest && !c.shot && (rest.v !== c.v || now > rest.until)) rest = null;
        // the ball: rolling along its putt, or lying where the one whose turn it is left it
        const active = k === c.hole ? c.players.find((p) => p.id === c.turn) ?? null : null;
        let at: Sample | null = null, s = 0, since = 0, who = active?.id ?? -1, ht = t;
        const rolling = putted;
        if (rolling) {
            const p = rolling.step(now, (e) => { view?.event(e); soundOf(h, e); if (e.k === 'lip') note('På hålkanten!', 1); else if (e.k === 'cup') holed(c, k); });
            at = p.ball; since = p.since; who = shotBy;
            // what moves goes by the ball's own time while it rolls
            ht = rolling.shot.t0 + since;
            const d = (clockNow() - ht + 86400) % 86400;
            lag = d < 20 ? d : 0;
            if (p.done) finish(rolling.shot, c);
        } else {
            lag = lag < 0.004 ? 0 : lag * Math.exp(-dt * 1.5);
            ht = holeClock();
            const lie = rest ?? (active && lieOf(active, k));
            if (rest) who = shotBy;
            if (lie) { at = ballAt(k, lie); s = lie.s; }
        }
        const b = at ?? STILL, [wx, wy, wz] = f.P(b.x, b.y, b.z + BALL_R);
        ball.position.set(wx, wy, wz);
        ball.visible = !b.hidden && !inCup;
        if (who >= 0) ballMat.color.set(ballColour(c, who));
        mini.ready = !inCup && !!view && !view.opening && c.turn === play.myId && !!meP && !meP.done && !rolling && !putted && !rest && !c.shot && !fade;
        mini.turnStroke = active?.strokes[k] ?? 0;
        view?.update({ ball: b, visible: ball.visible, colour: ballColour(c, who), t: ht, dt, turn: c.turn, s, shot: rolling?.shot ?? null, since });
        if (controls.strike && mini.ready) hit(mini.power);
        controls.strike = false;
        if (mini.note && now > mini.noteUntil) mini.note = '';
    });
    ctx.onUnmounted(() => {
        summer?.close();
        view?.dispose();
        drop();
        gone = true;
        geos.forEach((g) => g.dispose());
        [mat, ballGeo, ballMat].forEach((x) => x.dispose());
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && cols.map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});
