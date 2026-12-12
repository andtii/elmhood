// Bangolf (section 40): the courses tiles declare (town/tiles/<id>/minigolf.ts), drawn when their
// tile has loaded; the stairs down and up; a round of 18 holes for the local player: walk up to
// the ball, turn to aim, hold Space (or Slå) for the meter, let go. The ball runs by sim.ts on the
// shared clock, so the moving things it meets are where everybody sees them.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, SphereGeometry } from 'three';
import { MeshBuilder, type GenTile } from '@elmhood/town-kit';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { serverNow } from '../net/clock.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import type { Course, Hole } from './course.ts';
import { coursesByTile } from './places.ts';
import { HOLES } from './holes.ts';
import { BALL_R, heightOf, pathAt, shoot, speedOf, type Shot } from './sim.ts';
import { buildHole, HoleFrame, laneSolid } from './build.ts';
import { decorate, lampsView, moverView, TOWER_AT, type MoverView } from './deco.ts';
import { towerCopy } from './tower.ts';
import { buildEntrance, buildRoom } from './room.ts';
import { Labels } from './labels.ts';
import { mini, miniHold, miniMove, miniPress, MOST, scoreWord } from './store.ts';
import { sounds, themeSound } from './sound.ts';

const byTile = coursesByTile;

/** How near the ball the player must stand to hit it, the passages' and the counter's reach. */
const REACH = 2.2, DOOR_REACH = 1.6, COUNTER_REACH = 2.6;
/** The meter's period (s): up to full and back. */
const METER = 1.6;
/** The shared clock in seconds of the day: what sim.ts's movers run on. */
const clockNow = () => (serverNow() / 1000) % 86400;

type Built = { course: Course; frames: HoleFrame[]; views: MoverView[] };

export const Minigolf = component((ctx) => {
    const st = ctx.signal({ v: 0 });
    const root = new Group();
    root.name = 'bangolf';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    const lit = new MeshBasicMaterial({ color: '#7dff8a' }), dark = new MeshBasicMaterial({ color: '#444a50' });
    const geos: BufferGeometry[] = [];
    /** what else to let go of: hole 2's tower */
    const extras: (() => void)[] = [];
    let gone = false;
    const cols: { vertices: Float32Array; indices: Uint32Array }[] = [];
    const seen = new Set<string>();
    let built: Built | null = null;

    // the ball, the aim dots, confetti
    const ballGeo = new SphereGeometry(BALL_R, 14, 10), ballMat = new MeshStandardMaterial({ color: '#ff5aa5', roughness: 0.35 });
    const ball = new Mesh(ballGeo, ballMat);
    ball.visible = false;
    const dotGeo = new SphereGeometry(0.014, 6, 4), dotMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8 });
    const dots = Array.from({ length: 14 }, () => { const d = new Mesh(dotGeo, dotMat); d.visible = false; root.add(d); return d; });
    const N_CONF = 90, confPos = new Float32Array(N_CONF * 3), confVel = new Float32Array(N_CONF * 3), confCol = new Float32Array(N_CONF * 3);
    const confGeo = new BufferGeometry();
    confGeo.setAttribute('position', new BufferAttribute(confPos, 3));
    confGeo.setAttribute('color', new BufferAttribute(confCol, 3));
    const confetti = new Points(confGeo, new PointsMaterial({ size: 0.05, vertexColors: true, blending: AdditiveBlending, transparent: true }));
    confetti.visible = false; confetti.frustumCulled = false;
    let confT = 0;
    root.add(ball, confetti);

    function build(id: string, course: Course) {
        const m = new MeshBuilder(), solid = new MeshBuilder(), labels = new Labels();
        buildRoom(m, solid, course, labels);
        buildEntrance(m, solid, course, labels);
        const places = [...course.holes].sort((a, b) => a.n - b.n), frames: HoleFrame[] = [], views: MoverView[] = [];
        places.forEach((p, i) => {
            const h = HOLES[i];
            if (!h) return;
            const f = buildHole(m, h, p, labels);
            decorate(m, f, h, labels);
            laneSolid(solid, h, p);
            frames.push(f);
            for (const mv of h.movers ?? []) views.push(moverView(mv, h, f, mat));
            if (h.theme === 'tower') void towerCopy(f, ...TOWER_AT).then((t) => { if (!t) return; if (gone) { t.dispose(); return; } root.add(t.object); extras.push(t.dispose); });
            const lv = lampsView(h, f, lit, dark);
            if (lv) views.push(lv);
        });
        cols.push(solid.trimesh());
        const geo = m.geometry();
        geos.push(geo);
        const mesh = new Mesh(geo, mat);
        mesh.castShadow = true;
        root.add(mesh);
        const signs = labels.mesh();
        if (signs) { root.add(signs); geos.push(signs.geometry); }
        for (const v of views) root.add(v.object);
        // lights: a grid under the ceiling, one over the stair house's door
        const r = course.room;
        if (r) {
            const c = Math.cos(r.angle), s = Math.sin(r.angle), list = [];
            for (let u = r.u0 + 2.5; u < r.u1; u += 5) for (const v of [-20, -28, -38, -48]) list.push({ x: r.cx + u * c - v * s, z: r.cz + u * s + v * c, y: r.ceilingY - 0.2, r: 7, k: 0.8 });
            addLamps(`bangolf-${id}`, list);
        }
        if (course.entrance) addLamps(`bangolf-${id}-door`, [{ x: course.entrance.x - Math.sin(course.entrance.yaw) * 0.6, z: course.entrance.z - Math.cos(course.entrance.yaw) * 0.6, y: course.entrance.y + 2.3, r: 6, k: 0.7 }]);
        built = { course, frames, views };
        st.v++;
    }

    // a round
    let inCup = false, lie: [number, number] = [0, 0], shot: Shot | null = null, shotAt = 0, evAt = 0, nextAt = 0, meterAt = 0, held = false;
    const hole = (): Hole => HOLES[mini.hole]!;
    const frame = () => built!.frames[mini.hole]!;
    const note = (text: string, s = 2.2) => { mini.note = text; mini.noteUntil = performance.now() + s * 1000; };
    const toTee = () => { lie = [...hole().tee] as [number, number]; shot = null; inCup = false; mini.rolling = false; };
    const begin = () => {
        mini.playing = true; mini.card = false; mini.hole = 0; mini.strokes = HOLES.map(() => 0);
        toTee();
        note(`Hål 1: ${hole().name} · gå fram till bollen`, 3);
    };
    const next = () => {
        if (mini.hole + 1 >= HOLES.length) { mini.playing = false; mini.card = true; mini.ready = false; ball.visible = false; sounds.fanfare(true); return; }
        mini.hole++;
        toTee();
        note(`Hål ${mini.hole + 1}: ${hole().name} · par ${hole().par}`, 3);
    };
    const quit = () => { mini.playing = false; mini.ready = false; mini.charging = false; ball.visible = false; shot = null; };
    (window as unknown as { __minigolfQuit?: () => void }).__minigolfQuit = quit;
    if (import.meta.env.DEV) (window as unknown as { __minigolf: unknown }).__minigolf = { mini, get built() { return built; }, begin, quit, move: (x: number, y: number, z: number, yaw: number) => { miniMove.to = { x, y, z, yaw }; }, hit: (p: number) => hit(p), auto: () => autoHole(), get lie() { return lie; } };

    const hit = (p: number) => {
        const h = hole(), f = frame();
        const aim = f.aimOf(me.yaw);
        shot = shoot(h, lie[0], lie[1], aim, speedOf(p), clockNow());
        shotAt = performance.now(); evAt = 0;
        mini.strokes[mini.hole] = (mini.strokes[mini.hole] ?? 0) + 1;
        mini.strokes = [...mini.strokes];
        mini.rolling = true; mini.ready = false;
        sounds.putt(p);
    };
    /** Dev: play the hole by the solver (for checks, never in a build). */
    const autoHole = async () => {
        const { solve } = await import('./solve.ts');
        const h = hole(), sol = solve(h, clockNow(), h.par + 2);
        if (!sol) return false;
        for (const k of sol.strokes) {
            while (clockNow() < k.t) await new Promise((r) => setTimeout(r, 5));
            lie = [k.x, k.y];
            shot = shoot(h, k.x, k.y, k.aim, k.v, clockNow());
            shotAt = performance.now(); evAt = 0;
            mini.strokes[mini.hole] = (mini.strokes[mini.hole] ?? 0) + 1; mini.strokes = [...mini.strokes];
            mini.rolling = true; sounds.putt(0.5);
            while (shot) await new Promise((r) => setTimeout(r, 20));
            if (inCup) return true;
        }
        return inCup;
    };
    const finish = (s: Shot) => {
        const h = hole(), n = mini.strokes[mini.hole]!;
        mini.rolling = false; shot = null;
        if (s.holed) {
            const w = scoreWord(n, h.par);
            note(w, 2.6);
            sounds.fanfare(n === 1);
            if (n <= h.par) burst(s.x, s.y);
            inCup = true;
            nextAt = performance.now() + 2600;
            return;
        }
        if (s.water) {
            mini.strokes[mini.hole] = n + 1; mini.strokes = [...mini.strokes];
            note('Plask! +1 slag, tillbaka dit du slog', 2.2);
        } else lie = [s.x, s.y];
        if (mini.strokes[mini.hole]! >= MOST) { note(`${MOST} slag: bollen plockas upp`, 2.4); nextAt = performance.now() + 2400; }
    };
    function burst(x: number, y: number) {
        const h = hole(), [wx, wy, wz] = frame().P(x, y, heightOf(h, x, y) + 0.05);
        const pal = [[1, 0.35, 0.65], [0.95, 0.76, 0.3], [0.2, 0.84, 0.72], [0.3, 0.5, 1], [1, 1, 1]];
        for (let i = 0; i < N_CONF; i++) {
            confPos.set([wx, wy, wz], i * 3);
            const a = Math.random() * Math.PI * 2, up = 2 + Math.random() * 2.5, out = 0.4 + Math.random() * 1.2;
            confVel.set([Math.cos(a) * out, up, Math.sin(a) * out], i * 3);
            confCol.set(pal[i % pal.length]!, i * 3);
        }
        (confGeo.attributes.color as BufferAttribute).needsUpdate = true;
        confT = 1.8; confetti.visible = true;
    }

    // Space holds the meter (Player.tsx doesn't jump while the ball is ready)
    const typing = (e: Event) => { const t = e.target as HTMLElement | null; return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); };
    const down = (e: KeyboardEvent) => { if (e.code === 'Space' && !typing(e) && mini.ready) held = true; };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') held = false; };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);

    let lookIn = 0, black = 0, fade: { to: { x: number; y: number; z: number; yaw: number }; half: boolean } | null = null, passage = -1;
    useTimedFrame('bangolf', (_, dt) => {
        for (const [id, fn] of byTile) {
            if (seen.has(id) || !tileData.has(id)) continue;
            seen.add(id);
            const c = fn(tileData.get(id) as GenTile);
            if (c && !built) build(id, c);
        }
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
        if (inside || Math.hypot(px - course.holes[0]!.x, pz - course.holes[0]!.z) < 60) for (const v of built.views) v.update(t);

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
            const p = fade ? '' : passage >= 0 ? (course.passages[passage]!.y > course.start.y + 1 ? 'down' : 'up') : atCounter && !mini.playing ? 'start' : '';
            if (mini.prompt !== p) mini.prompt = p;
        }
        if (miniPress.pressed) {
            miniPress.pressed = false;
            if (mini.prompt === 'down' || mini.prompt === 'up') { const p = course.passages[passage]; if (p) { fade = { to: p.to, half: false }; mini.prompt = ''; } }
            else if (mini.prompt === 'start') begin();
        }

        // confetti
        if (confT > 0) {
            confT -= dt;
            for (let i = 0; i < N_CONF; i++) {
                confVel[i * 3 + 1]! -= 6 * dt;
                for (let k = 0; k < 3; k++) confPos[i * 3 + k]! += confVel[i * 3 + k]! * dt;
                confVel[i * 3]! *= 0.98; confVel[i * 3 + 2]! *= 0.98;
            }
            (confGeo.attributes.position as BufferAttribute).needsUpdate = true;
            if (confT <= 0) confetti.visible = false;
        }

        if (!mini.playing) { ball.visible = false; for (const d of dots) d.visible = false; if (mini.ready) mini.ready = false; if (mini.charging) mini.charging = false; return; }
        const h = hole(), f = frame();
        if (nextAt && now >= nextAt) { nextAt = 0; next(); if (!mini.playing) return; }
        // the ball: rolling along its shot, or lying
        let bx = lie[0], by = lie[1], hidden = false;
        if (shot) {
            const el = (now - shotAt) / 1000, s = pathAt(shot, el);
            bx = s.x; by = s.y; hidden = s.hidden;
            while (evAt < shot.events.length && shot.events[evAt]!.t <= el) {
                const e = shot.events[evAt++]!;
                if (e.k === 'wall') sounds.wall(e.v);
                else if (e.k === 'post') { if (h.notes) sounds.note(e.i); else sounds.post(e.v); }
                else if (e.k === 'mover') themeSound(h.theme, h.movers?.[e.i]?.look ?? '');
                else if (e.k === 'splash') sounds.splash();
                else if (e.k === 'tunnel') { if (h.theme === 'football') sounds.goal(); else sounds.tunnel(); }
                else if (e.k === 'back') sounds.back();
                else if (e.k === 'lip') sounds.lip();
                else if (e.k === 'cup') sounds.cup();
            }
            if (el >= shot.time) finish(shot);
        }
        const [wx, wy, wz] = f.P(bx, by, heightOf(h, bx, by) + BALL_R);
        ball.position.set(wx, wy, wz);
        ball.visible = !hidden && !inCup;
        // can it be hit?
        const ready = !shot && !nextAt && Math.hypot(px - wx, pz - wz) < REACH && Math.abs(py - (wy - BALL_R)) < 1.2 && !fade;
        if (mini.ready !== ready) mini.ready = ready;
        const holding = held || miniHold.down;
        if (ready && holding) {
            if (!mini.charging) { mini.charging = true; meterAt = now; }
            const ph = ((now - meterAt) / 1000 / METER) % 1;
            mini.power = ph < 0.5 ? ph * 2 : 2 - ph * 2;
        } else if (mini.charging) {
            mini.charging = false;
            if (ready) hit(Math.max(0.02, mini.power));
        }
        // the aim: dots from the ball the way the player faces, as long as the power
        const aim = f.aimOf(me.yaw), len = mini.charging ? 0.25 + mini.power * 2.2 : 0.6;
        dots.forEach((d, i) => {
            const k = (i + 1) / dots.length, x = bx + Math.sin(aim) * len * k, y = by + Math.cos(aim) * len * k;
            d.visible = ready;
            if (ready) { const p = f.P(x, y, heightOf(h, x, y) + 0.02); d.position.set(p[0], p[1], p[2]); }
        });
        if (mini.note && now > mini.noteUntil) mini.note = '';
    });
    ctx.onUnmounted(() => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
        for (const id of seen) { removeLamps(`bangolf-${id}`); removeLamps(`bangolf-${id}-door`); }
        built?.views.forEach((v) => v.dispose());
        gone = true;
        extras.forEach((d) => d());
        geos.forEach((g) => g.dispose());
        [mat, lit, dark, ballGeo, ballMat, dotGeo, dotMat, confGeo].forEach((x) => x.dispose());
        quit();
    });

    return () => (
        <group>
            <primitive object={root} />
            {st.v > 0 && cols.map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});
