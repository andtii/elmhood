import * as T from 'three';
import { MeshBuilder } from '@elmhood/town-kit';
import { halo, reflections, print } from '../games/table/print.ts';
import { showRoom } from '../games/table/room.ts';
import { disposeScene } from '../world/disposeScene.ts';
import { padNav } from '../games/pad.ts';
import { typingIn } from '../hud/typing.ts';
import { LITE } from '../device.ts';
import { strength, setup } from './putting.ts';
import { bench, bulbs, putter } from './bench.ts';
import { lane } from './lane.ts';
import { Labels } from './labels.ts';
import { LANE_UP } from './build.ts';
import { mini, controls } from './store.ts';
import { buildHole } from './build.ts';
import { between } from './sight.ts';
import { dress, type Look } from './look.ts';
import { nightfall } from './nightfall.ts';
import { EVENING, surroundings } from './surroundings.ts';
import type { Hole } from './course.ts';
import { comesAndGoes, BALL_R, below, circlesOf, heightOn, floorAt, lieHeight, pathAt, postsOf, ready as made, type Sample, type Shot, type ShotEvent } from './sim.ts';

const { damp, smoothstep } = T.MathUtils;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

/** A moment of the hole: the ball (where, and whether it shows), whose, the clock, the lie's state, the putt it is on and since when. */
export type Moment = { ball: Sample; visible: boolean; colour: string; t: number; dt: number; turn: number; s: number; shot: Shot | null; since: number };

export function table(gl: T.WebGLRenderer, town: T.Scene, h: Hole, look: Look | null = null) {
    const scene = new T.Scene(),
        camera = new T.PerspectiveCamera(43, 1, 0.025, 40);
    const sky = look?.colours.sky ?? '#123642';
    scene.background = new T.Color(sky);
    const fog = (scene.fog = new T.FogExp2(sky, 0.039));
    scene.environment = reflections('#ffd6a2');
    scene.environmentIntensity = 0.38;
    const outdoors = !!look && EVENING;
    const wood = bench(h, !outdoors);
    const around = outdoors ? surroundings(sky) : null;
    if (around) scene.add(around);
    const sun = new T.DirectionalLight('#ffdfaa', 2.3);
    sun.position.set(-4, 7, 0.5);
    sun.target.position.set(0, 0, -3.8);
    if (look) {
        // real shadows, so one sees what is over what; on a touch screen drawn once, of what stands still
        sun.castShadow = true;
        sun.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
        Object.assign(sun.shadow.camera, { left: -4.6, right: 4.6, top: 4.6, bottom: -4.6, near: 1, far: 18 });
        sun.shadow.normalBias = 0.012;
        sun.shadow.radius = 2.5;
        sun.shadow.autoUpdate = !LITE;
        sun.shadow.needsUpdate = true;
        wood.receiveShadow = true;
    }
    const pool = new T.PointLight('#ffd29a', 5, 5);
    pool.position.set(0.5, 1.8, -3.6);
    const dome = new T.HemisphereLight('#fff8e8', '#5a8897', 1.65);
    scene.add(sun, sun.target, pool, dome, wood);
    const evening = nightfall({ scene, sun, pool, dome, wall: around?.getObjectByName('wall') as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined });
    const m = new MeshBuilder(),
        labels = new Labels(2);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
    const place = { x: 0, y: -LANE_UP, z: 0, yaw: 0, n: h.n };
    // a hole made anew has a look of its own (look.ts), one of the first course's its theme (deco.ts)
    const dressed = look && dress(h, look, m, labels, place);
    if (dressed) scene.add(dressed.object);
    else if (h.decks) buildHole(m, h, place, labels);
    const pieces: Pick<ReturnType<typeof lane>, 'views'> = h.decks ? { views: [] } : lane(m, h, place, labels, mat);
    // A repeat of fibres in local metres (none on what is no felt). Keep the existing surface and obstacle colours.
    const cloth = look?.smooth ? null : print(256, 256, (g) => {
        g.fillStyle = '#eeeae8';
        g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 13000; i++) {
            g.fillStyle = i % 2 ? '#ffffff' : '#c3c0b9';
            g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2);
        }
    });
    if (cloth) cloth.wrapS = cloth.wrapT = T.RepeatWrapping;
    const geo = m.geometry(),
        pos = geo.getAttribute('position'),
        uv = [];
    for (let i = 0; i < pos.count; i++) uv.push(pos.getX(i), pos.getZ(i) + pos.getY(i));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    const surface = mat.clone();
    surface.map = cloth;
    const ground = new T.Mesh(geo, surface);
    ground.name = 'floors';
    ground.castShadow = ground.receiveShadow = true;
    scene.add(ground, ...pieces.views.map((v) => v.object));
    const signs = labels.mesh(),
        lights = h.decks ? null : bulbs(h);
    if (signs) scene.add(signs);
    if (lights) scene.add(lights);

    const ball = new T.Mesh(new T.SphereGeometry(BALL_R, 32, 20), new T.MeshStandardMaterial({ map: stripe(), roughness: 0.16, envMapIntensity: 2 }));
    ball.castShadow = !LITE;
    const club = putter(),
        stroke = new T.Group();
    stroke.add(club);
    const shadow = new T.Mesh(
        new T.PlaneGeometry(0.31, 0.31),
        new T.MeshBasicMaterial({ map: halo(), color: '#100b0b', transparent: true, opacity: 0.94, depthWrite: false }),
    );
    shadow.rotation.x = -Math.PI / 2;
    const shade = new T.InstancedMesh(shadow.geometry, shadow.material, 256);
    shade.count = 0;
    const stamp = new T.Object3D();
    stamp.rotation.x = -Math.PI / 2;
    const cast = (x: number, y: number, d: number, r: number) => {
        stamp.position.set(x, d, -y);
        stamp.scale.setScalar(r);
        stamp.updateMatrix();
        shade.setMatrixAt(shade.count++, stamp.matrix);
    };
    // (not under a post that can go: its shadow would lie on where it stood)
    for (const [i, [x, y, r]] of circlesOf(h).entries()) if (!postsOf(h)[i]!.when) cast(x, y, made(h).pegs[i]!.lo + 0.006, h.decks ? 8 * r + 0.35 : 18 * r);
    for (const ring of made(h).floors.filter((f) => !f.deck.legs && !comesAndGoes(f.deck)).flatMap((f) => f.rings))
        for (let j = 0; j < ring.length; j++) {
            const [ax, ay] = ring[j]!,
                [bx, by] = ring[(j + 1) % ring.length]!;
            const n = Math.ceil(Math.hypot(ax - bx, ay - by) / 0.14);
            for (let i = 0; i < n && shade.count < 256; i++) cast(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, -0.079, 1.9);
        }
    scene.add(shade);
    const ring = new T.Mesh(new T.RingGeometry(0.87, 1, 44), new T.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    const dots = new T.InstancedMesh(new T.SphereGeometry(0.014, 8, 6), new T.MeshBasicMaterial({ color: '#fff8ca' }), 18);
    dots.frustumCulled = false;
    const matrix = new T.Matrix4();
    // where something hides the ball it shows through, in its own colour
    const through = new T.Mesh(ball.geometry, new T.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthFunc: T.GreaterDepth, depthWrite: false, fog: false }));
    through.scale.setScalar(1.03); through.renderOrder = 4; through.name = 'fx'; ball.name = shadow.name = ring.name = dots.name = stroke.name = 'fx';
    scene.add(ball, through, shadow, stroke, ring, dots);
    /** How far the camera behind the ball has gone up over it (0..1), where it should be, and when that was last looked at: something stands between. */
    let aside = 0, farther = 1, lower = 0;
    const edges: [x: number, y: number, floor: number][] = [];
    for (const f of made(h).floors) for (const ring of f.rings) ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]!, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3); for (let q = 0; q < n; q++) edges.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n, f.i]); });
    /** For a narrow screen: how much farther off (times `far` m, at most `most` times), and how far to the side, the lane from 1 to 3.4 m ahead (by the cup: the cup) is all in the picture.
     *  Where all of it can't be (a lane that comes back beside itself), all of the floor the ball lies on is, and as much of the rest as there is room for. `half`: half its width at 1 m. */
    const fit = (half: number, far: number, near: number, most: number) => {
        const on = h.cup[1] - followY, mine = floorAt(h, followX, followY)?.i ?? -1;
        /** How far off it must be, `c` to the side, for the edges of floor `only` (left out: of them all) */
        const need = (c: number, only = -1) => {
            // never so far to the side that the ball itself is by the edge
            let off = Math.abs(c) / (0.7 * half * far);
            const take = (px: number, ahead: number, room: number) => { off = Math.max(off, ((Math.abs(px - followX - c) + room) / half - 0.93 * ahead) / far); };
            for (const [px, py, floor] of edges) { const ahead = py - followY; if (ahead > 1 && ahead < 3.4 && near < 0.5 && (only < 0 || floor === only)) take(px, ahead, 0.06); }
            if (on > -0.8 && on < 2.5 && (only < 0 || near >= 0.5)) take(h.cup[0], on, 0.12);
            return off;
        };
        let zoom = Infinity, side = 0;
        for (let q = -4; q <= 4; q++) {
            const c = q * 0.2, off = need(c);
            if (off < zoom - 0.02 || (off < zoom + 0.02 && Math.abs(c) < Math.abs(side))) { zoom = off; side = c; }
        }
        if (zoom <= most || mine < 0) return { zoom, side };
        let best = side, short = Infinity;
        for (let q = -4; q <= 4; q++) {
            // (first that its own floor is in the picture, then as near as may be to where all of it would be)
            const c = q * 0.2, miss = Math.max(0, need(c, mine) - most) * 100 + Math.abs(c - side);
            if (miss < short) { short = miss; best = c; }
        }
        return { zoom: most, side: best };
    };
    let over = 0, rise = 0, looked = -1, clearFor = 0, step = -1;
    const seen = new T.Vector3(), up1 = new T.Vector3();
    const back = (k: number, out: T.Vector3, height: number, behind: number) => out.set(followX + aside, followZ + height + 1.7 * k, -followY + lower + behind * (1 - 0.72 * k));
    // only the hole itself can stand between: not the wood, the table or what flies about
    const solid: T.Object3D[] = dressed ? [dressed.object, ground] : [ground];
    const STEPS = [0, 0.5, 1], EDGES = [-0.7, 0.7];
    /** Is one edge of the ball seen from there? One ray, through every triangle of the hole: the dear part. */
    const sees = (k: number, edge: number, height: number, behind: number) => {
        back(k, up1, height, behind);
        return !between(solid, seen.set(followX + edge * BALL_R, followZ + BALL_R * 1.5, -followY), up1);
    };
    const settle = (best: number) => {
        clearFor = best < rise ? clearFor + 1 : 0;
        if (best > rise || clearFor > 4) { rise = best; clearFor = 0; }
        step = -1;
    };
    const restore = showRoom(gl, town, scene, camera, 0.86);

    const keys = new Map<string, number>(),
        pad = padNav('.lv-ask', '.lk-btn');
    const clear = () => {
        keys.clear();
        controls.strike = false;
    };
    const down = (e: KeyboardEvent) => {
        if ((typingIn(e.target) && !(e.target instanceof HTMLInputElement && e.target.type === 'range')) || document.querySelector('.lv-ask')) return;
        skip();
        if (e.code.startsWith('Arrow') || e.code === 'ShiftLeft') {
            if (!e.repeat && mini.ready) {
                // A tap is a fine adjustment regardless of the frame rate.
                keys.set(e.code, performance.now());
                if (e.code === 'ArrowLeft') controls.aim -= 0.003;
                if (e.code === 'ArrowRight') controls.aim += 0.003;
                if (e.code === 'ArrowUp') mini.power = strength(mini.power + 0.005);
                if (e.code === 'ArrowDown') mini.power = strength(mini.power - 0.005);
            }
        } else if (e.code === 'Space') {
            if (!e.repeat && mini.ready) controls.strike = true;
        } else if (e.code === 'KeyV') {
            if (!e.repeat) mini.survey = !mini.survey;
        } else return;
        e.preventDefault();
    };
    const up = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    let lie = '',
        pulse = 0,
        size = 0,
        followX = 0,
        followY = 0,
        followZ = 0,
        along = 0, // how long a cut has gone along with the ball (s)
        snapped = false, // the last picture was from a cut that is there at once
        fresh = true;
    const target = new T.Quaternion(), lean = new T.Quaternion(), AHEAD = new T.Vector3(0, 0, 1);
    const pivot = new T.Vector3(),
        eye = new T.Vector3(),
        from = new T.Vector3(),
        to = new T.Vector3(),
        shaken = new T.Vector3();
    let clock = 0;
    /** A ring where the ball met something. */
    function contact(x: number, y: number, z: number, kind: ShotEvent['k'] | 'hit') {
        pulse = 0.42;
        size = kind === 'cup' ? 0.6 : kind === 'lip' ? 0.38 : 0.23;
        ring.position.set(x, z + 0.018, -y);
        ring.material.color.set(kind === 'lip' ? '#ff6435' : kind === 'cup' ? '#ffda45' : '#aefffa');
    }
    // the flight over the hole before the first putt: any press ends it
    const views = reduced.matches ? [] : h.opening ?? [], whole = views.reduce((n, v) => n + v.s, 0);
    let flying = views.length ? 0 : -1;
    const skip = () => { if (flying > 0.15) flying = -1; };
    window.addEventListener('pointerdown', skip);
    const spin = new T.Quaternion(), axle = new T.Vector3(), was = new T.Vector3();
    let state = -1, quake = 0;
    return {
        hole: h,
        /** still flying over it: nobody putts yet */
        get opening() { return flying >= 0; },
        /** What the ball did on its way, as it is played back; `hit`: the putt itself. */
        event(e: ShotEvent | 'hit', x = 0, y = 0, z = 0) {
            if (e === 'hit') { skip(); flying = -1; contact(x, y, z, 'hit'); return; }
            if (e.k !== 'on' && e.k !== 'fly' && e.k !== 'off') contact(e.x, e.y, e.z, e.k);
            if (!dressed) return;
            dressed.event(e, clock);
        },
        update({ ball: { x, y, z, air }, visible, colour, t, dt, turn, s, shot, since: elapsed }: Moment) {
            const rolling = !!shot;
            clock = t;
            // (the town turns its own shadows off on a grey day)
            if (look && (!LITE || fresh)) gl.shadowMap.needsUpdate = true;
            // what a putt set off is over once the next can be hit, but for what the lie keeps
            // (one who comes to the table in the midst of a putt sees it as that putt met it)
            if (dressed && (state === -1 || (!rolling && (mini.ready || state < 0))) && state !== s) { state = s; dressed.lie(s); }
            if (rolling) state = -2;
            dressed?.update({ t: elapsed, x, y, z, air, hidden: !visible }, rolling ? elapsed : -1, t, dt);
            if (dressed) evening(dressed.night());
            for (const view of pieces.views) view.update(t);
            if (lights) lights.material.emissiveIntensity = reduced.matches ? 0.8 : 1 + 0.68 * Math.sin(t * 4);
            const ready = mini.ready;
            const key = turn + ':' + x + ':' + y + ':' + s;
            if (ready && key !== lie) {
                lie = key;
                const start = setup(h, x, y, s);
                mini.distance = start.distance;
                mini.power = start.power;
                controls.aim = start.aim;
            }
            if (rolling) lie = '';
            const gamepad = navigator.getGamepads?.()[0];
            const dialog = !!document.querySelector('.lv-ask');
            if (dialog) {
                clear();
                if (gamepad) pad.step(gamepad, () => document.querySelector<HTMLButtonElement>('.lv-ask button')?.click());
            } else {
                if (gamepad && pad.pressed(gamepad, 3) && !fresh) mini.survey = !mini.survey;
                if (gamepad && pad.pressed(gamepad, 0) && !fresh) { if (ready) controls.strike = true; else skip(); }
                if (ready) {
                    const axis = (i: number, lo: string, hi: string) => {
                        const v = gamepad?.axes[i] ?? 0;
                        const held = (code: string) => keys.has(code) && performance.now() - keys.get(code)! > 150;
                        return Number(held(hi)) - Number(held(lo)) + (Math.abs(v) > 0.15 ? v ** 3 : 0);
                    };
                    const step = Math.min(0.05, dt);
                    controls.aim += axis(0, 'ArrowLeft', 'ArrowRight') * step * (keys.has('ShiftLeft') ? 0.15 : 1.55);
                    const change = axis(1, 'ArrowUp', 'ArrowDown');
                    if (change) mini.power = strength(mini.power - change * step * 0.48);
                }
            }
            const aim = controls.aim;
            ball.visible = shadow.visible = visible;
            ball.position.set(x, z + BALL_R, -y);
            ball.material.color.set(colour);
            through.visible = visible && !!h.decks && Math.hypot(x - h.cup[0], y - h.cup[1]) > 0.1; through.position.copy(ball.position); through.material.color.set(colour);
            if (was.distanceToSquared(ball.position) < 0.25) {
                // it rolls: turned by as far as it went; in the air it tumbles slowly, so that one sees its stripe
                axle.set(ball.position.z - was.z, 0, was.x - ball.position.x);
                const far = axle.length();
                if (far > 1e-6) ball.quaternion.premultiply(spin.setFromAxisAngle(axle.divideScalar(far), (far / BALL_R) * (air ? 0.1 : 1)));
            }
            was.copy(ball.position);
            const under = h.decks ? below(h, x, y, z, null, t) ?? -9 : z, up = Math.max(0, z - under);
            shadow.position.set(x + 0.009, under + 0.007, -y - 0.006);
            shadow.scale.setScalar(1 + Math.min(1.4, up * 1.6));
            shadow.material.opacity = 0.94 / (1 + up * 2.2);
            stroke.visible = dots.visible = ready;
            if (ready) {
                stroke.position.copy(ball.position);
                stroke.rotation.y = -aim;
                club.position.z = 0.09 + mini.power * 0.28;
                dots.count = 0;
                for (let i = 1; i <= 18; i++) {
                    const u = x + Math.sin(aim) * i * 0.09,
                        v = y + Math.cos(aim) * i * 0.09;
                    const f = floorAt(h, u, v, s);
                    if (!f) break;
                    dots.setMatrixAt(dots.count++, matrix.makeTranslation(u, heightOn(f, u, v) + 0.021, -v));
                }
                dots.instanceMatrix.needsUpdate = true;
            }
            // Reuse the sight beads as a brief tail of actual positions, including banks.
            if (shot && visible && !reduced.matches) {
                dots.visible = true;
                dots.count = 0;
                for (let i = 1; i <= 12; i++) {
                    if (elapsed < i * 0.013) break;
                    const p = pathAt(shot, elapsed - i * 0.013);
                    if (p.hidden) break;
                    // (so near the ball, a slow one's beads would stand out of it as a spike)
                    if (Math.hypot(p.x - x, p.y - y, p.z - z) < 0.065) continue;
                    const scale = (13 - i) / 12;
                    matrix.makeScale(scale, scale, scale);
                    matrix.setPosition(p.x, p.z + BALL_R, -p.y);
                    dots.setMatrixAt(dots.count++, matrix);
                }
                dots.instanceMatrix.needsUpdate = true;
            }
            pulse = Math.max(0, pulse - dt);
            ring.visible = pulse > 0;
            ring.scale.setScalar(reduced.matches ? 0.16 : 0.05 + size * (1 - pulse / 0.42));
            ring.material.opacity = pulse / 0.42;
            const canvas = gl.domElement;
            const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
            if (aspect !== camera.aspect) {
                camera.aspect = aspect;
                camera.updateProjectionMatrix();
            }
            const cut = dressed?.cut(aspect < 0.6) ?? null, survey = mini.survey && !cut?.snap;
            fog.density = survey ? 0.009 : 0.039;
            const rate = fresh || reduced.matches ? 1 : 1 - Math.exp(-dt * 12);
            const near = 1 - smoothstep(Math.hypot(x - h.cup[0], y - h.cup[1], h.decks ? 2 * (z - lieHeight(h, h.cup[0], h.cup[1], made(h).cup.i)) : 0), 0.22, 2.4);
            followX = fresh ? x : damp(followX, x, 18, dt);
            followY = fresh ? y : damp(followY, y, 18, dt);
            followZ = fresh ? z : damp(followZ, z, 9, dt);
            // a narrow screen stands farther off, and to the side the lane ahead lies on, so that no way in is off the picture
            const byTee = 1 - smoothstep(Math.hypot(x - h.tee[0], y - h.tee[1]), 0.8, 2.2), lift = h.theme === 'tower' ? 1.15 * (1 - smoothstep(y, 2.4, 4)) : (look?.teeLift?.[0] ?? 0) * byTee, off = h.theme === 'tower' ? lift : (look?.teeLift?.[1] ?? 0) * byTee, half = Math.tan((43 * Math.PI) / 360) * aspect;
            const most = near < 0.5 ? 2.1 : 4, fitted = aspect < 0.9 && h.decks ? fit(half, 3.36 + 0.65 * (lift + off) - 2.19 * near, near, most) : null, wider = Math.max(1, 0.7 / aspect, Math.min(most, fitted?.zoom ?? 0));
            farther = fresh ? wider : damp(farther, wider, 5, dt); aside = fresh ? fitted?.side ?? 0 : damp(aside, fitted?.side ?? 0, 5, dt);
            const zoom = farther;
            // (a cup that lies between the ball and the camera: down towards it, or the picture's foot cuts it off)
            lower = h.decks ? 0.5 * near * Math.min(1, Math.max(0, followY - h.cup[1])) : 0;
            let ease = rate;
            const moment = survey ? null : cut;
            if (survey) {
                eye.set(0, Math.max(16, 6.6 / aspect), -3.68);
                pivot.set(0, 0, -3.7);
            } else if (moment) {
                eye.set(...moment.eye);
                if (moment.at) pivot.set(...moment.at); else if (moment.along) pivot.set(x, z, -y); else pivot.set(followX, followZ, -followY);
                // a narrow screen stands farther off
                if (!moment.tall) eye.sub(pivot).multiplyScalar(Math.max(1, 0.95 / aspect)).add(pivot);
                ease = moment.snap ? 1 : 1 - Math.exp(-dt * (moment.along ? 16 : 7));
            } else {
                const push = rolling && !reduced.matches ? 0.18 : 0;
                const height = (1.88 + lift - 0.66 * near) * zoom, behind = (2.86 + off - 2.1 * near - push) * zoom;
                // now and then: is the ball seen from there? Up over what hides it, and down again when it has been free a while
                // (one ray a frame, or a phone stutters)
                if (h.decks && looked < 0) {
                    looked = t;
                    scene.updateMatrixWorld();
                    settle(STEPS.find((k) => EDGES.some((e) => sees(k, e, height, behind))) ?? 1);
                } else if (h.decks && (step >= 0 || Math.abs(t - looked) > 0.15)) {
                    looked = t;
                    step = Math.max(0, step);
                    const k = STEPS[step >> 1]!;
                    // higher than the highest it can't go: no need to look
                    if (k === 1) settle(1);
                    else if (sees(k, EDGES[step & 1]!, height, behind)) settle(k);
                    else step++;
                }
                over = fresh || reduced.matches ? rise : damp(over, rise, 5, dt);
                back(over, eye, height, behind);
                pivot.set(followX + aside, followZ, -followY + lower - (1.76 + lift * 0.63 - 1.63 * near - push) * zoom * (1 - 0.75 * over));
                if (flying >= 0) {
                    flying += dt;
                    if (flying >= whole) flying = -1;
                    else {
                        // from each view on to the next, the last one on to the ball
                        let i = 0, left = flying;
                        while (left > views[i]!.s) left -= views[i++]!.s;
                        const a = views[i]!, b = views[i + 1], k = smoothstep(left / a.s, i ? 0.15 : 0.35, 1);
                        from.set(a.eye[0], a.eye[2], -a.eye[1]); eye.lerpVectors(from, b ? to.set(b.eye[0], b.eye[2], -b.eye[1]) : to.copy(eye), k);
                        from.set(a.at[0], a.at[2], -a.at[1]); pivot.lerpVectors(from, b ? to.set(b.at[0], b.at[2], -b.at[1]) : to.copy(pivot), k);
                        eye.sub(pivot).multiplyScalar(b || k < 1 ? 1 + (Math.max(1, 0.95 / aspect) - 1) * (b ? 1 : 1 - k) : 1).add(pivot);
                        ease = 1;
                    }
                }
            }
            // (back from such a place at once too)
            if (snapped) ease = 1;
            snapped = !!moment?.snap;
            camera.position.sub(shaken).lerp(eye, ease);
            // going along with the ball it looks from where it is, not from where it is on its way to, and soon without lag: a quick ball stays in the picture
            along = moment?.along ? along + dt : 0;
            target.setFromRotationMatrix(matrix.lookAt(along ? camera.position : eye, pivot, camera.up));
            quake = dressed && !survey ? dressed.shake() : 0;
            shaken.set(Math.sin(t * 71), Math.sin(t * 83 + 1), 0).multiplyScalar(0.022 * quake);
            camera.position.add(shaken);
            if (moment?.tilt) target.multiply(lean.setFromAxisAngle(AHEAD, (moment.tilt * Math.PI) / 180));
            camera.quaternion.slerp(target, Math.max(ease, along && smoothstep(along, 0, 0.35)));
            fresh = false;
        },
        dispose() {
            clear();
            window.removeEventListener('keydown', down);
            window.removeEventListener('keyup', up);
            window.removeEventListener('blur', clear);
            window.removeEventListener('pointerdown', skip);
            restore();
            shade.dispose();
            dots.dispose();
            dressed?.dispose();
            disposeScene(scene);
        },
    };
}

/** The ball's skin: white bands on its colour, so one sees it roll. */
function stripe() {
    return print(128, 64, (g) => {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#d9d2d2'; g.fillRect(0, 26, 128, 12);
        g.fillStyle = '#c2b6b8'; for (const x of [16, 80]) g.fillRect(x, 0, 8, 64);
    });
}
