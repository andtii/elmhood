// The match as one plays it: the figures in their kit, hands on the ball, the meter beside the shooter,
// the camera from the side. It borrows the picture while a match is on (games/table/room.ts showRoom).
import * as T from 'three';
import { lookFromSeed, type Board } from '@elmhood/protocol';
import { basketball as K, passTarget } from '@elmhood/sports';
import { lookFor } from '../games/flow.ts';
import { showRoom } from '../games/table/room.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { FB } from '../kuller/figure.ts';
import { inKit } from '../court/Court.tsx';
import { readPad } from '../court/input.ts';
import { HOOP_KITS } from '../court/sides.ts';
import { arena } from './arena.ts';
import { liveEvents, liveSeats } from './session.ts';
import { liveSound, squeak } from './sound.ts';

const MEN = K.TEAM * 2, SIZE = 1.12, BALL = 1.45, TRAIL = 9;
type Fig = ReturnType<typeof makeKullerAvatar> & { band: T.Mesh; px: number; py: number; speed: number; vx: number; vy: number; follow: number };

export function room(gl: T.WebGLRenderer, town: T.Scene, board: Board) {
    const hall = arena(), { parts, court } = hall, scene = parts.scene;
    const camera = new T.PerspectiveCamera(38, 1, .5, 90);
    const restore = showRoom(gl, town, scene, camera, 1);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const flat = (color: string, opacity: number) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const onFloor = (geo: T.BufferGeometry, mat: T.Material) => { const m = new T.Mesh(geo.rotateX(-Math.PI / 2), mat); m.position.y = .03; scene.add(m); return m; };

    const ball = court.ball;
    ball.visible = true;
    ball.scale.setScalar(BALL);
    scene.add(ball);
    const shade = new T.MeshBasicMaterial({ map: parts.glow, color: '#1c0a12', transparent: true, opacity: .75, depthWrite: false });
    const feet = Array.from({ length: MEN + 1 }, () => onFloor(new T.PlaneGeometry(1.3, 1.1), shade));
    // who is who: ours with an arrow over the head, everybody else a person steers with a ring
    const rings = Array.from({ length: MEN }, (_, i) => onFloor(new T.RingGeometry(.46, .57, 30), flat(HOOP_KITS[i < K.TEAM ? 0 : 1]!.shirt, .95)));
    const mark = parts.mesh(scene, new T.ConeGeometry(.17, .26, 4).rotateX(Math.PI), new T.MeshBasicMaterial({ color: '#fff3cf' }), 0, 0, 2.5);
    const target = onFloor(new T.RingGeometry(.62, .7, 6), flat('#ffe08a', .9));

    // the meter: a bar beside the shooter, the green where one lets go
    const meter = new T.Group(), bar = (w: number, h: number, color: string, z: number) => {
        const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color, depthTest: false, transparent: true }));
        m.renderOrder = 20 + z; m.position.z = z * .001; meter.add(m);
        return m;
    };
    const TALL = 1.7;
    bar(.34, TALL + .12, '#170a26', 0);
    const green = bar(.24, 1, '#2fbf6b', 1), fill = bar(.24, 1, '#ffb14a', 2), tip = bar(.42, .06, '#ffffff', 3);
    fill.material.opacity = .75;
    meter.visible = false;
    scene.add(meter);

    const tail = Array.from({ length: TRAIL }, (_, i) => parts.flare(scene, '#ffb25a', 0, 0, 0, .62 - i * .05));
    const past = tail.map(() => new T.Vector3(0, -9, 0));
    const wave = parts.ring(scene, flat('#ffd88a', 1), 0, 0, K.TOP, .24, .02);

    let figs: Fig[] = [], castFor = '';
    function dropCast() { for (const f of figs) { f.group.removeFromParent(); f.band.geometry.dispose(); (f.band.material as T.Material).dispose(); f.dispose(); } figs = []; castFor = ''; }
    function cast() {
        const key = liveSeats.who.join() || 'computer';
        if (key === castFor) return;
        dropCast();
        castFor = key;
        for (let i = 0; i < MEN; i++) {
            const t = i < K.TEAM ? 0 : 1, who = liveSeats.who[(i % K.TEAM) * 2 + t];
            const look = inKit(who ? lookFor(who, String(who)) : lookFromSeed(`basket-${board.id}-${i}`), t, false, HOOP_KITS);
            const a = makeKullerAvatar(look, undefined, i * .17);
            const body = a.bones[FB.body]!, band = new T.Mesh(new T.TorusGeometry(.232, .03, 6, 26).rotateX(Math.PI / 2).scale(1, 1.3, .9), new T.MeshLambertMaterial({ color: HOOP_KITS[t]!.shorts }));
            band.position.y = 1.605 - body.position.y;
            body.add(band);
            a.group.scale.setScalar(SIZE);
            scene.add(a.group);
            figs.push({ ...a, band, px: NaN, py: NaN, speed: 0, vx: 0, vy: 0, follow: 0 });
        }
    }

    let time = 0, hype = 0, hypeSide = -1, hot = 0, age = 9, push = 0, camX = 0, camZ = 0, fresh = true, chirp = 0, mine = -1, seat = 0;
    let last: K.Basketball | null = null;
    liveEvents.on = (k, side, who) => {
        const x = last ? last.ball.x : 0;
        liveSound(k, side === seat % 2, who >= 0 && who === mine, Math.max(.2, 1 - Math.abs(x - camX) / 16));
        if (k === K.SHOT && figs[who]) figs[who]!.follow = .5;
        if (k === K.SHOT) hot = 0;
        if (k === K.PERFECT) hot = 1.6;
        if (k === K.TWO || k === K.THREE || k === K.SLAM) {
            court.hoops[side]!.swing = .9;
            hype = k === K.TWO ? .7 : 1.25; hypeSide = side; age = 0;
            wave.position.set(K.way(side) * (14 - K.RIM_IN), 3.05, 0);
        } else if (k === K.BLOCK || k === K.STEAL) { hype = Math.max(hype, .4); hypeSide = side; }
        else if (k === K.END) { hype = 2.2; hypeSide = side; }
        else if (k === K.RIM || k === K.GLASS) { const h = court.hoops[x > 0 ? 0 : 1]!; h.swing = Math.max(h.swing, .35); }
    };

    const spot = new T.Vector3(), grip = new T.Vector3();
    function pose(f: Fig, q: K.Baller, i: number, m: K.Basketball, dt: number) {
        if (Number.isNaN(f.px)) { f.px = q.x; f.py = q.y; }
        const vx = (q.x - f.px) / Math.max(dt, .001), vy = (q.y - f.py) / Math.max(dt, .001), v = Math.min(9, Math.hypot(vx, vy));
        f.speed += (v - f.speed) * Math.min(1, dt * 12);
        f.px = q.x; f.py = q.y;
        // soles squeak where somebody turns hard
        if (chirp <= 0 && v > 2.5 && Math.hypot(f.vx, f.vy) > 2.5 && f.vx * vx + f.vy * vy < 0) { squeak(); chirp = .22; }
        const k = Math.min(1, dt * 14);
        f.vx += (vx - f.vx) * k; f.vy += (vy - f.vy) * k;
        f.follow = Math.max(0, f.follow - dt);
        f.group.position.set(q.x, .02 + q.h, q.y);
        f.group.rotation.y = -q.face - Math.PI / 2;
        const up = q.h > .03;
        f.update(dt, up ? 0 : f.speed, up ? 'idle' : f.speed > 3.4 ? 'run' : f.speed > .35 ? 'walk' : 'idle', 0);
        const R = f.bones[FB.handR]!.position, L = f.bones[FB.handL]!.position, legs = [f.bones[FB.legR]!, f.bones[FB.legL]!] as const;
        if (up) { legs[0].rotation.x = -.5 * Math.min(1, q.h * 2); legs[1].rotation.x = .55 * Math.min(1, q.h * 2); }
        const has = m.ball.owner === i, c = m.p[m.ball.owner], foe = !!c && (m.ball.owner < K.TEAM) !== (i < K.TEAM);
        if (has) {
            f.group.updateMatrixWorld();
            f.group.worldToLocal(grip.copy(ball.position));
            if (q.act === K.DUNKING) { R.copy(grip).add(spot.set(.05, .16, .06)); L.set(-.34, 1.15 + q.h * .3, -.12); }
            else if (q.charge >= 0) { R.copy(grip).add(spot.set(.1, -.1, .13)); L.copy(grip).add(spot.set(-.17, .02, .02)); }
            // dribbled: the hand meets it at the top and waits there while it is down
            else { R.set(grip.x, Math.max(.62, grip.y + .17), grip.z + .03); L.x -= .08; L.y += .1; L.z -= .1; }
        } else if (f.follow > 0) { R.set(.12, 1.98, -.34); L.set(-.16, 1.86, -.26); }
        else if (up) { R.set(.2, 2.02, -.16); L.set(-.2, 2.02, -.16); }
        else if (foe && Math.hypot(c.x - q.x, c.y - q.y) < 2.6) {
            const w = Math.sin(time * 9 + i) * .05;
            R.x += .15; R.y += .34 + w; R.z -= .14; L.x -= .15; L.y += .34 - w; L.z -= .14;
        }
        if (q.stun > 0) f.group.rotation.z = Math.sin(q.stun * 22) * .16; else f.group.rotation.z = 0;
    }

    function shoot(m: K.Basketball, q: K.Baller | undefined) {
        meter.visible = !!q && q.charge >= 0;
        if (!q || q.charge < 0) return;
        const half = K.zone(m.far(mine), m.pressed(mine)), at = (c: number) => (c / K.TOP - .5) * TALL, c = Math.min(q.charge, K.TOP);
        meter.position.set(q.x - 1, 1.75 + q.h * .5, q.y + .1);
        meter.quaternion.copy(camera.quaternion);
        const lo = Math.max(0, K.GREEN - half), hi = Math.min(K.TOP, K.GREEN + half);
        green.scale.y = at(hi) - at(lo); green.position.y = (at(hi) + at(lo)) / 2;
        fill.scale.y = Math.max(.01, at(c) + TALL / 2); fill.position.y = -TALL / 2 + fill.scale.y / 2;
        tip.position.y = at(c);
        const now = Math.abs(c - K.GREEN) < half;
        fill.material.color.set(now ? '#7dffa8' : c > K.GREEN ? '#ff5b46' : '#ffb14a');
        meter.scale.setScalar(now ? 1.08 : 1);
    }

    const eye = new T.Vector3(), look = new T.Vector3();
    function film(m: K.Basketball, dt: number) {
        const aspect = innerWidth / innerHeight, tall = T.MathUtils.clamp((1.45 - aspect) / .95, 0, 1), b = m.ball, still = reduced.matches;
        const most = T.MathUtils.lerp(8, 10, tall), lead = still || b.owner < 0 ? 0 : b.vx * .3;
        const wantX = T.MathUtils.clamp(b.x * T.MathUtils.lerp(.84, .95, tall) + lead, -most, most), wantZ = b.y * T.MathUtils.lerp(.42, .15, tall);
        const k = fresh ? 1 : 1 - Math.exp(-dt * 3.4);
        camX += (wantX - camX) * k; camZ += (wantZ - camZ) * k;
        const slam = !still && m.p.some((q) => q.act === K.DUNKING);
        push += ((slam ? 1 : 0) - push) * (1 - Math.exp(-dt * 5));
        fresh = false;
        eye.set(camX * .97, T.MathUtils.lerp(8.6, 15.5, tall), camZ + T.MathUtils.lerp(17.6, 20.5, tall));
        look.set(camX, T.MathUtils.lerp(1.55, .6, tall), camZ - .7);
        camera.aspect = aspect;
        camera.fov = T.MathUtils.lerp(33, 54, tall) - push * 3.5;
        camera.position.copy(eye);
        camera.lookAt(look);
        camera.updateProjectionMatrix();
    }

    function draw(m: K.Basketball, dt: number, s: number) {
        last = m; seat = Math.max(0, s); mine = s >= 0 ? m.ctl[s] ?? -1 : -1;
        time += dt; chirp -= dt; hot = Math.max(0, hot - dt); age += dt; hype *= Math.exp(-dt * 1.1);
        cast();
        const b = m.ball;
        ball.position.set(b.x, .02 + b.h, b.y);
        const v = Math.hypot(b.vx, b.vy);
        // rolls the way it goes; a shot spins back
        if (b.owner < 0 && v > .1) ball.rotateOnWorldAxis(spot.set(b.vy / v, 0, -b.vx / v), (b.worth > 0 ? -9 : v * 5) * dt);
        else if (b.owner >= 0) ball.rotation.x += dt * 3;
        m.p.forEach((q, i) => {
            pose(figs[i]!, q, i, m, dt);
            feet[i]!.position.set(q.x, .026, q.y);
            feet[i]!.scale.setScalar(1 - Math.min(.5, q.h * .5));
            const person = m.on.some((on, k) => on && m.ctl[k] === i);
            rings[i]!.visible = person;
            rings[i]!.position.set(q.x, .034, q.y);
            rings[i]!.scale.setScalar(i === mine ? 1.12 : .9);
        });
        feet[MEN]!.position.set(b.x, .028, b.y);
        feet[MEN]!.scale.setScalar(Math.max(.25, .5 - b.h * .07));
        const me = m.p[mine];
        mark.visible = !!me;
        if (me) mark.position.set(me.x, 2.52 + me.h + (b.owner === mine && me.charge >= 0 ? .75 : 0) + (reduced.matches ? 0 : Math.sin(time * 5) * .05), me.y);
        const has = !!me && b.owner === mine && me.charge < 0 && me.act === K.FEET;
        target.visible = has;
        if (has) {
            const pad = readPad(), to = m.p[passTarget(m.p, mine, Math.hypot(pad.mx, pad.my) > .3 ? Math.atan2(pad.my, pad.mx) : me.face)];
            if (to) target.position.set(to.x, .036, to.y);
            target.rotation.y = time * 1.4;
        }
        film(m, dt);
        shoot(m, b.owner === mine ? me : undefined);
        // a perfect shot burns on its way
        past.pop(); past.unshift(ball.position.clone());
        const burn = hot > 0 && b.owner < 0 && !reduced.matches;
        tail.forEach((f, i) => { f.visible = burn; f.position.copy(past[i]!); f.material.opacity = .55 * (1 - i / TRAIL); });
        wave.visible = age < .5 && !reduced.matches;
        wave.scale.setScalar(1 + age * 7);
        (wave.material as T.MeshBasicMaterial).opacity = 1 - age * 2;
        court.update(reduced.matches ? 2 : dt);
        if (!reduced.matches) { hall.run(dt); hall.stand(time, hype, hypeSide); }
    }
    return { draw, dispose() {
        restore();
        liveEvents.on = () => {};
        dropCast();
        hall.dispose();
    } };
}
