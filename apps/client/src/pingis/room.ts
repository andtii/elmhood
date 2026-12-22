import { CircleGeometry, Color, ConeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3, PerspectiveCamera, type Scene, type WebGLRenderer } from 'three';
import { decodeLook, lookFromSeed, type Board, type CharacterLook } from '@elmhood/protocol';
import { MeshBuilder } from '@elmhood/town-kit';
import { EV_OVER, EV_POINT, pingisSeats as seatCount, HALF_L, HALF_W, RUN_Y, RUND, SPOT_X, S_OUT, S_RUN, TOP, facing } from '@elmhood/sports';
import { peers } from '../net/net.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { buildTable, makeRacket } from './model.ts';
import { pingisEvents, pingisSeats } from './session.ts';
import { pingisSound } from './sound.ts';
import type { PingisFrame } from './frame.ts';

import { court } from './court.ts';
import { showRoom } from '../games/table/room.ts';
import { effects } from './effects.ts';

type Figure = ReturnType<typeof makeKullerAvatar> & { px: number; py: number; speed: number; racket: ReturnType<typeof makeRacket> };

const BALL_DRAWN = 0.034;

export function room(gl: WebGLRenderer, town: Scene, board: Board) {
    const parts = court(buildTable());
    const camera = new PerspectiveCamera(45, 1, .03, 45);
    const restore = showRoom(gl, town, parts.scene, camera, 1);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fx = effects(parts);
    // the match's things, in the table's frame (x along it, z across, y up from the ground)
    const field = new Group();
    parts.scene.add(field);
    const ball = new Mesh(new SphereGeometry(BALL_DRAWN, 16, 12), new MeshStandardMaterial({ color: '#fff6e6', roughness: 0.35, emissive: new Color('#3a3226') }));
    const shadow = new Mesh(new CircleGeometry(1, 16).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.scale.setScalar(BALL_DRAWN * 1.1);
    field.add(ball, shadow);
    // our own hand and racket, in first person
    const own = makeRacket();
    const skin = new Mesh(new SphereGeometry(0.035, 12, 10), new MeshStandardMaterial({ color: '#e8b894', roughness: 0.8 }));
    skin.scale.set(1, 1.2, 0.9);
    skin.position.set(0, -0.045, 0);
    own.group.add(skin);
    own.group.scale.setScalar(1.38);
    own.group.visible = false;
    field.add(own.group);
    // rundpingis: the way round the table on the ground, and an arrow ahead of us while we run
    const way = (() => {
        const m = new MeshBuilder(), col = new Color('#ffe27a'), w = 0.04, y = 0.012;
        const seg = (x0: number, z0: number, x1: number, z1: number) => {
            const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), nx = -dz / l * w, nz = dx / l * w;
            for (let s = 0; s < l; s += 0.3) {
                const a = s / l, b = Math.min(1, (s + 0.18) / l);
                m.quad([x0 + dx * a - nx, y, z0 + dz * a - nz], [x0 + dx * a + nx, y, z0 + dz * a + nz], [x0 + dx * b + nx, y, z0 + dz * b + nz], [x0 + dx * b - nx, y, z0 + dz * b - nz], col, [0, 1, 0]);
            }
        };
        const X = SPOT_X, Y = RUN_Y;
        seg(-X, -Y, X, -Y); seg(X, -Y, X, Y); seg(X, Y, -X, Y); seg(-X, Y, -X, -Y);
        const mesh = new Mesh(m.geometry(), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }));
        mesh.visible = false;
        return mesh;
    })();
    const arrow = new Mesh(new ConeGeometry(0.12, 0.3, 12).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: '#ffe27a' }));
    arrow.visible = false;
    field.add(way, arrow);

    let figs: (Figure | null)[] = [];
    let castFor = '';
    function dropCast() {
        for (const f of figs) if (f) { field.remove(f.group, f.racket.group); f.dispose(); f.racket.dispose(); }
        figs = [];
        castFor = '';
    }

    /** The figures: people in their own looks, the computer's in seeded ones; none for us. */
    function cast(frame: PingisFrame, game: string) {
        const key = `${game}:${pingisSeats.mine}:${pingisSeats.who.join(',')}:${frame.p.length}`;
        if (key === castFor) return;
        dropCast();
        castFor = key;
        const lookOf = (id: number): CharacterLook => {
            const p = peers.get(id);
            return decodeLook(p?.look) ?? lookFromSeed(p?.name ?? String(id));
        };
        for (let i = 0; i < frame.p.length; i++) {
            if (i === pingisSeats.mine) { figs.push(null); continue; }
            const id = pingisSeats.who[i];
            const look = id ? lookOf(id) : lookFromSeed(`pingis-${game}-${i}`);
            const a = makeKullerAvatar({ ...look, hat: 'none', accessories: [] }, undefined, i * 0.17);
            const racket = makeRacket();
            racket.group.scale.setScalar(1.15);
            field.add(a.group, racket.group);
            figs.push({ ...a, racket, px: frame.p[i]!.x, py: frame.p[i]!.y, speed: 0 });
        }
    }

    function place(f: Figure, x: number, y: number, face: number, dt: number) {
        const d = Math.hypot(x - f.px, y - f.py);
        const v = dt > 0 ? Math.min(10, d / dt) : 0;
        f.speed += (v - f.speed) * Math.min(1, dt * 10);
        f.px = x; f.py = y;
        f.group.position.set(x, 0, y);
        f.group.rotation.y = -face - Math.PI / 2;
        f.update(dt, f.speed, f.speed > 3 ? 'run' : f.speed > 0.3 ? 'walk' : 'idle', 0);
    }

    /** Where a racket at the table is held: at the hand's place across, up to the ball when it comes. */
    function holdRacket(g: Group, frame: PingisFrame, i: number, reach: number, turn = 0) {
        const p = frame.p[i]!, f = facing(p.end), b = frame.ball;
        const coming = b.vx * f < 0 && -b.x * f > 0.3 && !frame.held;
        const up = coming ? Math.max(TOP - .035, Math.min(TOP + .48, b.h - .11)) : TOP + .04;
        const sw = p.swing;
        g.position.set(p.x + f * (reach + sw * 0.16), up + sw * .17, p.y);
        // the face towards the other end, tipped forward, and swung up and through after a hit
        g.rotation.set(0, (f > 0 ? 0 : Math.PI) + turn, -0.22 - sw * 0.7);
        if (frame.held && frame.server === i) {
            // the server: the racket low and back, the ball in the other hand
            g.position.y = TOP + 0.05;
        }
    }

    pingisEvents.on = (k, side, who) => {
        const fr = lastFrame;
        let near = 0.6;
        const mine = fr?.p[pingisSeats.mine];
        if (fr && mine) {
            const d = Math.hypot(fr.ball.x - mine.x, fr.ball.y - mine.y);
            near = Math.max(0, Math.min(1, 1 - (d - 0.4) / 3));
        }
        const ours = k === EV_POINT ? (fr?.mode === RUND ? who !== pingisSeats.mine : who >= 0 && who % 2 !== pingisSeats.mine % 2)
            : k === EV_OVER ? (fr?.mode === RUND ? who === pingisSeats.mine : side === pingisSeats.mine % 2) : false;
        fx.event(k, fr);
        pingisSound(k, near, ours);
    };
    let lastFrame: PingisFrame | null = null;

    const camPos = new Vector3(), camAt = new Vector3(), wp = new Vector3(), wa = new Vector3();
    let camInit = false;
    const shade = new MeshBasicMaterial({ color: 0x071429, transparent: true, opacity: .38, depthWrite: false });
    const feet = Array.from({ length: seatCount(RUND) }, () => {
        const disk = new Mesh(shadow.geometry, shade);
        disk.scale.set(.32, 1, .2);
        field.add(disk);
        return disk;
    });

    function update(frame: PingisFrame, seat: number, dt: number) {
        lastFrame = frame;
        if (import.meta.env.DEV) (window as unknown as { __pingis: { drawn: unknown } }).__pingis.drawn = frame;
        cast(frame, `${board.id}:${frame.mode}`);
        const rund = frame.mode === RUND;
        way.visible = rund;

        frame.p.forEach((p, i) => {
            const f = figs[i];
            if (!f) return;
            const fc = facing(p.end);
            f.racket.group.visible = p.st !== S_OUT;
            if (p.st === S_RUN) {
                const dx = p.x - f.px, dy = p.y - f.py;
                place(f, p.x, p.y, Math.hypot(dx, dy) > 1e-4 ? Math.atan2(dy, dx) : 0, dt);
                f.racket.group.position.set(p.x, 0.85, p.y);
                f.racket.group.rotation.set(0, 0, 0);
                return;
            }
            // the body a little to the left of the racket hand, facing along the table
            const body = p.st === 0 ? p.y - fc * 0.26 : p.y;
            place(f, p.x, body, p.st === S_OUT ? (p.y > 0 ? -Math.PI / 2 : Math.PI / 2) : fc > 0 ? 0 : Math.PI, dt);
            if (p.st === 0) holdRacket(f.racket.group, frame, i, 0.34);
            else { f.racket.group.position.set(p.x + fc * 0.1, 0.8, body + fc * 0.25); f.racket.group.rotation.set(0, 0, 0); }
        });

        feet.forEach((disk, i) => {
            const figure = figs[i];
            disk.visible = !!figure;
            if (figure) disk.position.set(figure.px, .008, figure.py);
        });
        const b = frame.ball;
        ball.position.set(b.x, b.h + BALL_DRAWN - 0.02, b.y);
        const onTop = Math.abs(b.x) <= HALF_L && Math.abs(b.y) <= HALF_W;
        shadow.position.set(b.x, onTop ? TOP + 0.003 : 0.01, b.y);
        shadow.visible = b.h < 3;

        const q = frame.p[seat];
        if (!q) return;
        const f = facing(q.end);
        own.group.visible = q.st === 0;
        if (q.st === 0) holdRacket(own.group, frame, seat, 0.55, 0.6);

        const aspect = gl.domElement.clientWidth / Math.max(1, gl.domElement.clientHeight);
        const still = reduced.matches;
        fx.update(frame, seat, dt, still);
        // Keep the entire stroke in frame. A small pan follows the ball, never the hand.
        const back = Math.max(0, 1 / aspect - .85);
        let px = -f * (3.05 + back), py = 0, height = 1.97 + back * .74;
        let ex = -f * .21, ey = still ? 0 : Math.max(-.1, Math.min(.1, b.y * .1));
        if (q.st === S_OUT) {
            px = 0; py = Math.sign(q.y || 1) * (4 + back); height += .8;
            ex = ey = 0;
        } else if (q.st === S_RUN && !still) {
            px = q.x * 1.65; py = q.y * 2.3; height += .55;
            ex = 0;
        }
        arrow.visible = q.st === S_RUN;
        if (q.st === S_RUN) {
            // ahead of us along the way: towards the other end's queue
            const to = q.end, tx = -facing(to) * (SPOT_X + 0.35), ty = -facing(to) * 0.95;
            const dx = tx - q.x, dy = ty - q.y, l = Math.hypot(dx, dy) || 1;
            const ax = Math.abs(q.y) < RUN_Y - 0.1 ? 0 : -facing(to) * 1, ay = Math.abs(q.y) < RUN_Y - 0.1 ? Math.sign(ty - q.y) || 1 : 0;
            const dirx = l < 1.2 ? dx / l : ax || dx / l, diry = l < 1.2 ? dy / l : ay;
            arrow.position.set(q.x + dirx * 0.9, 0.25, q.y + diry * 0.9);
            arrow.lookAt(field.localToWorld(wa.set(q.x + dirx * 2, 0.25, q.y + diry * 2)));
        }
        // nobody stands in our eyes: a figure nearer than that is not drawn (the queue behind the table, a runner passing)
        figs.forEach((fg, i) => {
            if (!fg) return;
            const near = Math.hypot(fg.px - px, fg.py - py) < .85;
            const behind = q.st === 0 && fg.px * f < -1.45 && Math.abs(fg.py) < 1.1;
            fg.group.visible = !near && !behind;
            fg.racket.group.visible &&= fg.group.visible;
            feet[i]!.visible = fg.group.visible;
        });

        const k = camInit && !still ? 1 - Math.exp(-dt * 9) : 1;
        camInit = true;
        camPos.lerp(wp.set(px, height, py), k);
        camAt.lerp(wa.set(ex, TOP, ey), k);
        camera.position.copy(camPos);
        camera.lookAt(camAt);
        if (camera.aspect !== aspect) {
            camera.aspect = aspect;
            camera.fov = Math.max(45, Math.min(78, 44 / aspect));
            camera.updateProjectionMatrix();
        }
    }

    return { update, dispose() {
        restore();
        pingisEvents.on = () => {};
        dropCast();
        parts.dispose();
    } };
}
