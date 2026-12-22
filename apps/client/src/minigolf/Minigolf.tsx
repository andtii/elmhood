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
import { lane } from './lane.ts';
import type { table } from './view.ts';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../net/clock.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import type { Course } from './course.ts';
import { coursesByTile } from './places.ts';
import { HOLES } from './holes.ts';
import { BALL_R, V_MAX, heightOf, pathAt, shoot, speedOf, type Shot } from './sim.ts';
import { HoleFrame, laneSolid } from './build.ts';
import { type MoverView } from './deco.ts';

import { buildEntrance, buildRoom } from './room.ts';
import { Labels } from './labels.ts';
import { ballColour, meOnCard, mini, miniCard, miniCards, controls, personalBest, miniMove, miniPress, MOST, myMiniCard, scoreWord, sendMini } from './store.ts';
import type { MiniCard, MiniPlayer } from '@elmhood/protocol';
import { myGame, play } from '../games/state.ts';
import { BOARDS } from '../games/boards.ts';
import { sendGame } from '../net/net.ts';
import { openLobby } from '../games/GameLobby.tsx';
import { pressGame } from '../games/flow.ts';
import { sounds, themeSound } from './sound.ts';
import { watched } from '../version/watch.ts';
const DOOR_REACH = 1.6, COUNTER_REACH = 2.6;
const clockNow = () => (serverNow() / 1000) % 86400;

type Built = { id: string; course: Course; frames: HoleFrame[]; views: MoverView[]; objs: Object3D[]; geos: BufferGeometry[]; extras: (() => void)[] };

/** The hall is built when the player comes within NEAR metres of it and let go beyond FAR (not
 *  while it is played or the player is inside): nothing ahead of time, nothing kept. */
const NEAR = 120, FAR = 200;

export const Minigolf = component((ctx) => {
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'bangolf';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const lit = new MeshBasicMaterial({ color: '#7dff8a' }), dark = new MeshBasicMaterial({ color: '#444a50' });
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
        const m = new MeshBuilder(), solid = new MeshBuilder(), labels = new Labels();
        const objs: Object3D[] = [], own: BufferGeometry[] = [], extras: (() => void)[] = [];
        buildRoom(m, solid, course, labels);
        buildEntrance(m, solid, course, labels);
        const places = [...course.holes].sort((a, b) => a.n - b.n), frames: HoleFrame[] = [], views: MoverView[] = [];
        places.forEach((p, i) => {
            const h = HOLES[i];
            if (!h) return;
            const part = lane(m,h,p,labels,mat,lit,dark);
            laneSolid(solid, h, p);
            frames.push(part.frame);
            views.push(...part.views);
            void part.tower?.then((t) => { if (!t) return; if (gone || built?.extras !== extras) { t.dispose(); return; } root.add(t.object); objs.push(t.object); extras.push(t.dispose); });
        });
        cols.length = 0;
        cols.push(solid.trimesh());
        const geo = m.geometry();
        own.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = true;
        objs.push(mesh);
        const signs = labels.mesh();
        if (signs) { objs.push(signs); own.push(signs.geometry); }
        for (const v of views) objs.push(v.object);
        root.add(...objs);
        // lights: a grid under the ceiling, one over the stair house's door
        const r = course.room;
        if (r) {
            const c = Math.cos(r.angle), s = Math.sin(r.angle), list = [];
            for (let u = r.u0 + 2.5; u < r.u1; u += 5) for (const v of [-20, -28, -38, -48]) list.push({ x: r.cx + u * c - v * s, z: r.cz + u * s + v * c, y: r.ceilingY - 0.2, r: 7, k: 0.8 });
            addLamps(`bangolf-${id}`, list);
        }
        if (course.entrance) addLamps(`bangolf-${id}-door`, [{ x: course.entrance.x - Math.sin(course.entrance.yaw) * 0.6, z: course.entrance.z - Math.cos(course.entrance.yaw) * 0.6, y: course.entrance.y + 2.3, r: 6, k: 0.7 }]);
        built = { id, course, frames, views, objs, geos: own, extras };
        st.v++;
    }

    /** Let the hall go: its meshes, colliders, lamps and moving things. */
    function drop() {
        if (!built) return;
        const b = built;
        built = null;
        root.remove(...b.objs);
        b.views.forEach((v) => v.dispose());
        b.extras.forEach((d) => d());
        b.geos.forEach((g) => g.dispose());
        removeLamps(`bangolf-${b.id}`); removeLamps(`bangolf-${b.id}-door`);
        cols.length = 0;
        st.v++;
    }

    /** How far the player is from a course: its counter, or its hall's middle. */
    const farFrom = (c: Course, x: number, z: number) => Math.min(Math.hypot(x - c.start.x, z - c.start.z), c.room ? Math.hypot(x - c.room.cx, z - c.room.cz) : Infinity);

    // a round: the server's card (a game at a board) says whose turn, which hole and where each
    // ball lies; a putt rolls on every player's screen from the same lie, aim, speed and clock
    let shot: Shot | null = null, shotAt = 0, evAt = 0, shotMine = false, shotBy = -1, shotHole = -1, seenShot = '';
    /** where the last putt stopped, shown until the card moves on (its `v` then) */
    let rest: { x: number; y: number; v: number } | null = null;
    let inCup = false, shownHole = -1, shownTurn = -1, shownOver = -1, downFor = -1;
    // back on a new connection, and the card has no putt of mine rolling: it is putted again from where
    // the card says the ball lies (a new server numbers its games anew, so its results are new too)
    miniCards.back = (c) => {
        shownOver = -1;
        if (c.shot?.id === play.myId) return;
        shot = null; shotMine = false; rest = null; mini.rolling = false;
    };
    const note = (text: string, s = 2.2) => { mini.note = text; mini.noteUntil = performance.now() + s * 1000; };
    const nameIn = (c: MiniCard, id: number) => (id === play.myId ? 'Du' : c.players.find((p) => p.id === id)?.name ?? '…');
    /** Where player `p`'s ball lies on hole `k`: the tee before the first putt. */
    const lieOf = (p: MiniPlayer, k: number): [number, number] => ((p.strokes[k] ?? 0) <= 0 ? [...HOLES[k]!.tee] as [number, number] : [p.x, p.y]);
    const board = () => BOARDS.find((b) => b.kind === 'minigolf') ?? null;
    const quit = () => { if (myGame()?.kind === 'minigolf') sendGame('leave'); };
    (window as unknown as { __minigolfQuit?: () => void }).__minigolfQuit = quit;

    /** Putt from `lie` on hole `k`: rolls here at once, and goes to the server. */
    const putt = (k: number, lie: [number, number], aim: number, v: number) => {
        const t = clockNow();
        shot = shoot(HOLES[k]!, lie[0], lie[1], aim, v, t);
        view?.contact(...lie, "hit");
        shotAt = performance.now(); evAt = 0; shotMine = true; shotBy = play.myId; shotHole = k; rest = null;
        mini.rolling = true; mini.ready = false;
        sendMini({ type: 'minigolf', action: 'hit', x: lie[0], y: lie[1], aim, v, t, holed: false, water: false });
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
        const k = c0.hole, h = HOLES[k]!, sol = solve(h, clockNow(), h.par + 2);
        if (!sol) return false;
        for (const st of sol.strokes) {
            while (clockNow() < st.t) await new Promise((r) => setTimeout(r, 5));
            putt(k, [st.x, st.y], st.aim, st.v);
            sounds.putt(0.5);
            while (shot || rest) await new Promise((r) => setTimeout(r, 20));
            await new Promise((r) => setTimeout(r, 400));   // the card after the report
            const now = myMiniCard();
            if (!now || now.hole !== k || meOnCard(now)?.done) return true;
        }
        return false;
    };
    if (import.meta.env.DEV) (window as unknown as { __minigolf: unknown }).__minigolf = { mini, miniCard, get built() { return built; }, solo: () => pressGame('minigolf', 'solo', board()), quit, move: (x: number, y: number, z: number, yaw: number) => { miniMove.to = { x, y, z, yaw }; }, hit: (p: number) => hit(p), auto: () => autoHole() };

    /** The putt rolling has come to its end: who putted reports it; everyone hears and sees it. */
    const finish = (s: Shot, c: MiniCard | null) => {
        const k = shotHole, h = HOLES[k]!;
        mini.rolling = false;
        if (shotMine) sendMini({ type: 'minigolf', action: 'rest', x: s.x, y: s.y, aim: 0, v: 0, t: 0, holed: s.holed, water: s.water });
        const n = c?.players.find((p) => p.id === shotBy)?.strokes[k] ?? 0, who = shotBy === play.myId ? '' : `${c ? nameIn(c, shotBy) : ''}: `;
        if (s.holed) {
            note(who + scoreWord(n, h.par), 2.6);
            sounds.fanfare(n === 1);
            inCup = true;
        } else if (s.water) note(shotBy === play.myId ? 'Plask! +1 slag, tillbaka dit du slog' : `${who}plask! +1 slag`, 2.2);
        else if (Math.hypot(s.x-h.cup[0],s.y-h.cup[1])<.24 && n < MOST) {
            note(who+'Så nära!',1.4);
            sounds.near();
        }
        else if (n + 1 > MOST && shotBy === play.myId) note(`${MOST} slag: bollen plockas upp`, 2.4);
        // shown where it stopped until the card says so: by whoever putted, or while the card still has the putt rolling
        rest = s.water || s.holed || !(shotMine || c?.shot) ? null : { x: s.x, y: s.y, v: c?.v ?? -1 };
        shot = null; shotMine = false;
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
        } else if (farFrom(built.course, me.position.x, me.position.z) > FAR && !mini.inside && myGame()?.kind !== 'minigolf') drop();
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
        if (!view && (inside || Math.hypot(px - course.holes[0]!.x, pz - course.holes[0]!.z) < 60)) for (const v of built.views) v.update(t);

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
            if (mini.prompt !== p) mini.prompt = p;
        }
        if (miniPress.pressed) {
            miniPress.pressed = false;
            if (mini.prompt === 'down' || mini.prompt === 'up') { const p = course.passages[passage]; if (p) { fade = { to: p.to, half: false }; mini.prompt = ''; } }
            else if (mini.prompt === 'start') { const b = board(); if (b) openLobby('minigolf', b.id); }
        }

        const g = myGame(), mg = g?.kind === 'minigolf' ? g : null, c = mg ? myMiniCard() : null;
        // a round begins (or I joined one): down the stairs, once
        if (mg && (mg.phase === 'counting' || mg.phase === 'playing') && downFor !== mg.id && !fade && !inside && Math.hypot(px - course.start.x, pz - course.start.z) < 80) {
            downFor = mg.id;
            const p = course.passages.find((q) => q.y > course.start.y + 1);
            if (p) fade = { to: p.to, half: false };
        }
        const live = !!mg && mg.phase === 'playing' && !!c && !c.over;
        const meP = c ? meOnCard(c) : null;
        if (mini.playing !== (live && !!meP)) mini.playing = live && !!meP;
        if (c && c.over && shownOver !== c.game && meP) {
            shownOver = c.game;
            mini.best = personalBest(c.players.length === 1 && meP.done ? meP.strokes : undefined);
            mini.card = true; mini.ready = false;
            sounds.fanfare(c.winners.includes(play.myId));
        }
        if (!live || !c) {
            if (shot) { shot = null; shotMine = false; mini.rolling = false; }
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
        const k = shot ? shotHole : c.hole, h = HOLES[k]!, f = built.frames[k]!;
        if (make && view?.hole !== h) {
            view?.dispose();
            view = make(three.gl as WebGLRenderer, three.scene as Scene, h);
            mini.previous = 0;
            mini.card = false;
        }
        if (k !== shownHole) {
            shownHole = k; mini.hole = k; inCup = false; rest = null;

        }
        if (!shot && c.turn !== shownTurn) {
            shownTurn = c.turn; inCup = false;
            if (c.players.length > 1 && c.turn >= 0) setTimeout(() => { if (!mini.note) note(c.turn === play.myId ? 'Din tur!' : `${nameIn(c, c.turn)}s tur`, 2); }, 1200);
        }
        if (meP) { const s = meP.strokes; if (s.length !== mini.strokes.length || s.some((n, i) => n !== mini.strokes[i])) mini.strokes = [...s]; }
        const turnName = c.turn === play.myId ? '' : nameIn(c, c.turn);
        if (mini.turnName !== turnName) mini.turnName = turnName;
        // another player's putt: roll it here too
        if (c.shot) {
            const key = `${c.game}:${c.shot.id}:${c.shot.at}`;
            if (key !== seenShot) {
                seenShot = key;
                if (!(c.shot.id === play.myId && shotMine)) {
                    shot = shoot(HOLES[c.hole]!, c.shot.x, c.shot.y, c.shot.aim, c.shot.v, c.shot.t);
                    shotAt = now - Math.max(0, serverNow() - c.shot.at); evAt = 0; shotMine = false;
                    mini.rolling = true;
                    sounds.putt(c.shot.v / V_MAX);
                    view?.contact(c.shot.x, c.shot.y, 'hit');
                    shotBy = c.shot.id; shotHole = c.hole; rest = null;
                }
            }
        }
        if (rest && rest.v !== c.v && !c.shot) rest = null;
        // the ball: rolling along its putt, or lying where the one whose turn it is left it
        const active = k === c.hole ? c.players.find((p) => p.id === c.turn) ?? null : null;
        let bx = 0, by = 0, hidden = false, who = active?.id ?? -1;
        if (shot) {
            const el = (now - shotAt) / 1000, s = pathAt(shot, el);
            bx = s.x; by = s.y; hidden = s.hidden; who = shotBy;
            while (evAt < shot.events.length && shot.events[evAt]!.t <= el) {
                const e = shot.events[evAt++]!;
                view?.contact(e.x, e.y, e.k);
                if (e.k === 'wall') sounds.wall(e.v);
                else if (e.k === 'post') { if (h.notes) sounds.note(e.i); else sounds.post(e.v); }
                else if (e.k === 'mover') themeSound(h.theme, h.movers?.[e.i]?.look ?? '');
                else if (e.k === 'splash') sounds.splash();
                else if (e.k === 'tunnel') { if (h.theme === 'football') sounds.goal(); else sounds.tunnel(); }
                else if (e.k === 'back') sounds.back();
                else if (e.k === 'lip') { sounds.lip(); note('På hålkanten!', 1); }
                else if (e.k === 'cup') sounds.cup();
            }
            if (el >= shot.time) finish(shot, c);
        } else if (rest) { bx = rest.x; by = rest.y; who = shotBy; }
        else if (active) [bx, by] = lieOf(active, k);
        else hidden = true;
        const [wx, wy, wz] = f.P(bx, by, heightOf(h, bx, by) + BALL_R);
        ball.position.set(wx, wy, wz);
        ball.visible = !hidden && !inCup;
        if (who >= 0) ballMat.color.set(ballColour(c, who));
        mini.ready = !inCup && !!view && c.turn === play.myId && !!meP && !meP.done && !shot && !rest && !c.shot && !fade;
        mini.turnStroke = active?.strokes[k] ?? 0;
        view?.update(bx, by, ball.visible, ballColour(c, who), t, dt, c.turn, shot, (now - shotAt) / 1000);
        if (controls.strike && mini.ready) hit(mini.power);
        controls.strike = false;
        if (mini.note && now > mini.noteUntil) mini.note = '';
    });
    ctx.onUnmounted(() => {
        view?.dispose();
        drop();
        gone = true;
        geos.forEach((g) => g.dispose());
        [mat, lit, dark, ballGeo, ballMat].forEach((x) => x.dispose());
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && cols.map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});
