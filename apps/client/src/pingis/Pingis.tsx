// The pingis tables in town and a match at one (AGENTS.md section 56): every board of kind pingis
// with a `table` is drawn as it stands (model.ts) when the player is near, and is solid. While we
// play at one (session.ts) we see it with our own eyes: no figure of our own, only our hand with its
// racket in front of us, following where the mouse or the finger puts it; the others are figures
// with rackets. In rundpingis the camera runs round the table with us, the head turned to the table,
// and a line on the ground shows the way; in the queue and when out we watch from where we stand.
import { component } from 'sigx';
import { Collider } from '@sigx/three-rapier';
import { CircleGeometry, Color, ConeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SphereGeometry, Vector3, type PerspectiveCamera } from 'three';
import { decodeLook, lookFromSeed, type Board, type CharacterLook } from '@elmhood/protocol';
import { MeshBuilder } from '@elmhood/town-kit';
import { HALF_L, HALF_W, RUN_Y, RUND, SPOT_X, S_OUT, S_QUEUE, S_RUN, TOP, facing } from '@elmhood/sports';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { BOARDS } from '../games/boards.ts';
import { peers } from '../net/net.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { buildTable, makeRacket } from './model.ts';
import { pingis, pingisEvents, pingisFrame, pingisSeats } from './session.ts';
import { pingisSound } from './sound.ts';
import { EV_OVER, EV_POINT } from '@elmhood/sports';
import type { PingisFrame } from './frame.ts';

/** A table is built when the player comes within NEAR metres and let go beyond FAR. */
const NEAR = 80, FAR = 120;
/** Our eyes above the ground while we play (m): a child's, not far over the table. */
const EYE = 1.32;
/** The ball as drawn: a little larger than its 20 mm, to be seen from the other end. */
const BALL_DRAWN = 0.026;

/** Where the camera stands while we play; Player.tsx puts it there. */
export const pingisView = { on: false, pos: new Vector3(), at: new Vector3(), fov: 62 };

/** Hands the camera to the table while a match is on; true when it did (the town figure hides). */
export function pingisCam(cam: PerspectiveCamera): boolean {
    if (!pingisView.on) return false;
    cam.position.copy(pingisView.pos);
    cam.lookAt(pingisView.at);
    if (Math.abs(cam.fov - pingisView.fov) > 0.01) { cam.fov = pingisView.fov; cam.updateProjectionMatrix(); }
    return true;
}

type Figure = ReturnType<typeof makeKullerAvatar> & { px: number; py: number; speed: number; racket: ReturnType<typeof makeRacket> };
type Built = { mesh: Mesh; net: Mesh; solid: { vertices: Float32Array; indices: Uint32Array } };

/** A table's solid in world metres: its own frame turned by `yaw` and moved to its place. */
function toWorld(s: { vertices: Float32Array; indices: Uint32Array }, b: Board): { vertices: Float32Array; indices: Uint32Array } {
    const t = b.table!, c = Math.cos(t.yaw), sn = Math.sin(t.yaw), v = new Float32Array(s.vertices.length);
    for (let i = 0; i < v.length; i += 3) {
        const x = s.vertices[i]!, y = s.vertices[i + 1]!, z = s.vertices[i + 2]!;
        v[i] = t.x + c * x + sn * z; v[i + 1] = t.y + y; v[i + 2] = t.z - sn * x + c * z;
    }
    return { vertices: v, indices: s.indices };
}

export const Pingis = component((ctx) => {
    const root = new Group();
    root.name = 'pingis';
    const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    const built = new Map<string, Built>();
    const cols = new Map<string, { vertices: Float32Array; indices: Uint32Array }>();
    const sig = ctx.signal({ v: 0 });

    // the match's things, in the table's frame (x along it, z across, y up from the ground)
    const field = new Group();
    field.visible = false;
    root.add(field);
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
    let fieldBoard: Board | null = null;
    ctx.onUnmounted(() => { dropCast(); own.dispose(); for (const b of built.values()) b.mesh.geometry.dispose(); });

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
        const up = coming ? Math.max(TOP + 0.06, Math.min(TOP + 0.5, b.h)) : TOP + 0.12;
        const sw = p.swing;
        g.position.set(p.x + f * (reach + sw * 0.16), up + sw * 0.12, p.y);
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
        pingisSound(k, near, ours);
    };
    let lastFrame: PingisFrame | null = null;

    const camPos = new Vector3(), camAt = new Vector3(), wp = new Vector3(), wa = new Vector3();
    let camInit = false;

    useTimedFrame('pingis', (_s, dt) => {
        const playing = pingis.on ? fieldBoard?.id : undefined;
        for (const b of BOARDS) {
            const t = b.table;
            if (!t || b.kind !== 'pingis') continue;
            const d = Math.hypot(t.x - me.position.x, t.z - me.position.z);
            const has = built.get(b.id);
            if (has) {
                if (d > FAR && playing !== b.id) {
                    root.remove(has.mesh);
                    has.mesh.geometry.dispose();
                    built.delete(b.id); cols.delete(b.id); sig.v++;
                }
                continue;
            }
            if (d > NEAR) continue;
            const bt = buildTable();
            const mesh = new Mesh(bt.geo, mat);
            mesh.castShadow = true; mesh.receiveShadow = true;
            mesh.add(bt.net);
            mesh.position.set(t.x, t.y, t.z);
            mesh.rotation.y = t.yaw;
            root.add(mesh);
            built.set(b.id, { mesh, net: bt.net, solid: bt.solid });
            cols.set(b.id, toWorld(bt.solid, b));
            sig.v++;
        }

        const now = performance.now();
        const live = pingisFrame(now);
        if (!live) {
            if (field.visible) { field.visible = false; dropCast(); }
            pingisView.on = false; camInit = false; lastFrame = null;
            return;
        }
        const { frame, board, seat } = live;
        lastFrame = frame;
        if (import.meta.env.DEV) (window as unknown as { __pingis: { drawn: unknown } }).__pingis.drawn = frame;
        const t = board.table!;
        if (fieldBoard !== board) {
            fieldBoard = board;
            field.position.set(t.x, t.y, t.z);
            field.rotation.y = t.yaw;
        }
        cast(frame, `${board.id}:${frame.mode}`);
        field.visible = true;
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

        const b = frame.ball;
        ball.position.set(b.x, b.h + BALL_DRAWN - 0.02, b.y);
        const onTop = Math.abs(b.x) <= HALF_L && Math.abs(b.y) <= HALF_W;
        shadow.position.set(b.x, onTop ? TOP + 0.003 : 0.01, b.y);
        shadow.visible = b.h < 3;

        // the camera: our eyes
        const q = frame.p[seat];
        if (!q) { pingisView.on = false; return; }
        const f = facing(q.end);
        own.group.visible = q.st === 0;
        if (q.st === 0) holdRacket(own.group, frame, seat, 0.55, 0.6);
        let px: number, py: number, ex: number, ey: number, eh: number;
        if (q.st === 0) {
            // at the table: our body just left of the racket hand; we look down the table, a little after the ball
            px = q.x - f * 0.12; py = q.y * 0.75 - f * 0.2;
            ex = f * 0.75; ey = py * 0.35 + b.y * 0.25; eh = TOP - 0.05;
        } else if (q.st === S_OUT) {
            px = 0; py = q.y > 0 ? RUN_Y + 2.4 : -RUN_Y - 2.4;
            ex = b.x * 0.4; ey = 0; eh = TOP;
        } else {
            // running or waiting: where we are, the head turned to the table and the ball
            px = q.x; py = q.y;
            ex = b.x * 0.5; ey = b.y * 0.4; eh = TOP;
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
        figs.forEach((fg) => { if (fg) { const near = Math.hypot(fg.px - px, fg.py - py) < 0.85; fg.group.visible = !near; fg.racket.group.visible &&= !near; } });
        const k = camInit ? Math.min(1, dt * (q.st === 0 ? 9 : 5)) : 1;
        camInit = true;
        wp.set(px, q.st === S_OUT ? 2.1 : EYE, py);
        wa.set(ex, eh, ey);
        field.updateMatrixWorld();
        field.localToWorld(wp); field.localToWorld(wa);
        camPos.lerp(wp, k); camAt.lerp(wa, k);
        if (k === 1) { camPos.copy(wp); camAt.copy(wa); }
        pingisView.pos.copy(camPos); pingisView.at.copy(camAt); pingisView.on = true;
        pingisView.fov = q.st === 0 ? 64 : q.st === S_QUEUE || q.st === S_RUN ? 70 : 58;
    });

    return () => (
        <group>
            <primitive object={root} />
            {sig.v >= 0 && [...cols.values()].map((c) => <Collider shape="trimesh" args={[c.vertices, c.indices]} />)}
        </group>
    );
});
