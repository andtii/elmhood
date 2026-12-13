// The sports hall a badminton game is played in (AGENTS.md section 46): drawn inside the school's
// building only while we play there (session.ts), and let go when the game ends, so it costs
// nothing to anyone walking past. Its walls close round the court, so the camera inside sees the
// hall and not the town: the court, the net, wall bars, benches, the lights; the two players in
// kit with rackets; the shuttle. The camera looks at it from the side, high and at an angle.
import { component } from 'sigx';
import { BackSide, BoxGeometry, CircleGeometry, BufferGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, type Material } from 'three';
import { decodeLook, lookFromSeed, type Board, type CharacterLook } from '@elmhood/protocol';
import { useTimedFrame } from '../meter/timing.ts';
import { heightAt } from '../world/terrain.ts';
import { play } from '../games/state.ts';
import { peers } from '../net/net.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { DEFAULT_LOOK, savedLook } from '../kuller/look.ts';
import { addLamps, removeLamps } from '../sky/lamps.ts';
import { courtView, inKit } from '../court/Court.tsx';
import { sidePeople } from '../court/sides.ts';
import { badEvents, badFrame, badView } from './session.ts';
import { HALF_L, HALF_W, HALF_WD, NET_H, SHORT } from './sim.ts';
import type { Frame } from './frame.ts';
import { badSound } from './sound.ts';

/** The hall inside: length (along the court), width, height (m). Kept inside the building's block. */
export const HALL = { len: 22, wid: 16, h: 6.2 };
const UP = new Vector3(0, 1, 0);

type Fig = ReturnType<typeof makeKullerAvatar> & { racket: Group; px: number; py: number; speed: number };

/** Everything of the hall, made when a game starts and let go when it ends. */
function buildHall(): { group: Group; dispose: () => void } {
    const group = new Group();
    const geos: BufferGeometry[] = [], mats: Material[] = [];
    const g = <T extends BufferGeometry>(x: T) => (geos.push(x), x);
    const m = <T extends Material>(x: T) => (mats.push(x), x);
    const box = (w: number, h: number, d: number, mat: Material, x: number, y: number, z: number) => {
        const b = new Mesh(g(new BoxGeometry(w, h, d)), mat);
        b.position.set(x, y, z);
        group.add(b);
        return b;
    };
    const wall = m(new MeshStandardMaterial({ color: '#e9e3d6', roughness: 0.9, side: BackSide }));
    const wood = m(new MeshStandardMaterial({ color: '#c99556', roughness: 0.6 }));
    const panel = m(new MeshStandardMaterial({ color: '#b98a54', roughness: 0.7 }));
    const mat = m(new MeshStandardMaterial({ color: '#2f7d5a', roughness: 0.75 }));
    const white = m(new MeshBasicMaterial({ color: '#f4f4ef' }));
    const steel = m(new MeshStandardMaterial({ color: '#d7dade', roughness: 0.4, metalness: 0.3 }));
    const bench = m(new MeshStandardMaterial({ color: '#8a5a32', roughness: 0.7 }));
    const light = m(new MeshBasicMaterial({ color: '#fffbea' }));
    const netMat = m(new MeshBasicMaterial({ color: '#1d2228', transparent: true, opacity: 0.45, depthWrite: false, side: 2 }));

    // the room: walls and ceiling seen from inside, the wooden floor, a wooden panel round the walls
    const room = new Mesh(g(new BoxGeometry(HALL.len, HALL.h, HALL.wid)), wall);
    room.position.y = HALL.h / 2;
    group.add(room);
    const floor = new Mesh(g(new PlaneGeometry(HALL.len, HALL.wid).rotateX(-Math.PI / 2)), wood);
    floor.position.y = 0.005;
    group.add(floor);
    for (const s of [-1, 1]) {
        box(HALL.len, 1.1, 0.04, panel, 0, 0.55, s * (HALL.wid / 2 - 0.03));
        box(0.04, 1.1, HALL.wid, panel, s * (HALL.len / 2 - 0.03), 0.55, 0);
    }
    // the court: a green mat with white lines
    const mt = new Mesh(g(new PlaneGeometry(HALF_L * 2 + 1.6, HALF_WD * 2 + 1.4).rotateX(-Math.PI / 2)), mat);
    mt.position.y = 0.012;
    group.add(mt);
    const lw = 0.045, ly = 0.02;
    const line = (x0: number, z0: number, x1: number, z1: number) => box(Math.max(lw, Math.abs(x1 - x0)), 0.004, Math.max(lw, Math.abs(z1 - z0)), white, (x0 + x1) / 2, ly, (z0 + z1) / 2);
    for (const s of [-1, 1]) {
        line(-HALF_L, s * HALF_WD, HALF_L, s * HALF_WD);        // the doubles side lines
        line(-HALF_L, s * HALF_W, HALF_L, s * HALF_W);          // the singles side lines
        line(s * HALF_L, -HALF_WD, s * HALF_L, HALF_WD);        // the back lines
        line(s * (HALF_L - 0.76), -HALF_WD, s * (HALF_L - 0.76), HALF_WD);   // doubles' long service lines
        line(s * SHORT, -HALF_WD, s * SHORT, HALF_WD);          // the short service lines
        line(s * SHORT, 0, s * HALF_L, 0);                      // the middle lines
    }
    // the net: two posts, the mesh, the white band along its top
    for (const s of [-1, 1]) box(0.05, NET_H + 0.02, 0.05, steel, 0, (NET_H + 0.02) / 2, s * (HALF_WD + 0.08));
    const net = new Mesh(g(new PlaneGeometry(HALF_WD * 2 + 0.1, 0.76)), netMat);
    net.rotation.y = Math.PI / 2;
    net.position.set(0, NET_H - 0.38, 0);
    group.add(net);
    box(0.02, 0.06, HALF_WD * 2 + 0.12, white, 0, NET_H - 0.03, 0);
    // wall bars along the far wall (the camera looks at it), benches under them
    const zb = -HALL.wid / 2 + 0.12;
    for (let i = 0; i < 12; i++) {
        const x = -HALL.len / 2 + 2 + i * 1.05;
        for (const dx of [0, 0.9]) box(0.06, 2.5, 0.08, bench, x + dx, 1.25, zb);
        for (let r = 0; r < 14; r++) box(0.9, 0.035, 0.035, bench, x + 0.45, 0.25 + r * 0.16, zb + 0.02);
    }
    for (const x of [-7, 0.5, 7]) { box(4, 0.06, 0.32, bench, x, 0.42, -HALL.wid / 2 + 1.1); for (const dx of [-1.8, 1.8]) box(0.06, 0.42, 0.28, bench, x + dx, 0.21, -HALL.wid / 2 + 1.1); }
    // the lights: rows of panels under the ceiling
    for (let i = -2; i <= 2; i++) for (const z of [-4, 0, 4]) box(1.4, 0.06, 0.5, light, i * 4.2, HALL.h - 0.05, z);
    group.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    return { group, dispose: () => { geos.forEach((x) => x.dispose()); mats.forEach((x) => x.dispose()); } };
}

export const Hall = component((ctx) => {
    const root = new Group();
    root.name = 'badminton';
    let hall: { group: Group; dispose: () => void; board: Board } | null = null;
    // the shuttle: a cork and a white skirt, drawn twice its size so it is seen from the camera
    const cork = new Mesh(new SphereGeometry(0.05, 10, 8), new MeshStandardMaterial({ color: '#f1e7d0', roughness: 0.6 }));
    const skirtGeo = new ConeGeometry(0.075, 0.13, 12, 1, true).translate(0, -0.065, 0);
    const skirt = new Mesh(skirtGeo, new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, side: 2 }));
    const shuttle = new Group();
    // the cork at the group's origin, the skirt opening towards -y: the group's +y is the way it flies
    shuttle.add(cork, skirt);
    const shadow = new Mesh(new PlaneGeometry(0.22, 0.22).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
    // where the shuttle comes down: a ring on the floor to run to, yellow when it comes to us
    const ringGeo = new TorusGeometry(0.5, 0.06, 6, 32).rotateX(-Math.PI / 2);
    const ringMat = new MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.85, depthWrite: false });
    const ring = new Mesh(ringGeo, ringMat);
    const dotGeo = new CircleGeometry(0.16, 20).rotateX(-Math.PI / 2);
    const dot = new Mesh(dotGeo, ringMat);
    ring.add(dot);
    ring.visible = false;
    const handleGeo = new BoxGeometry(0.025, 0.25, 0.025), headGeo = new TorusGeometry(0.11, 0.012, 6, 18), stringGeo = new PlaneGeometry(0.2, 0.26);
    const handleMat = new MeshStandardMaterial({ color: '#2a2a2a' }), headMats = ['#e84a3a', '#2d6fd6'].map((c) => new MeshStandardMaterial({ color: c, metalness: 0.3, roughness: 0.4 }));
    const stringMat = new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, side: 2, depthWrite: false });
    let figs: Fig[] = [];
    let castFor = '';
    const prev = new Vector3();

    function racket(t: number): Group {
        const r = new Group(), arm = new Group();
        const handle = new Mesh(handleGeo, handleMat); handle.position.y = 0.12;
        const head = new Mesh(headGeo, headMats[t]!); head.scale.y = 1.25; head.position.y = 0.38;
        const str = new Mesh(stringGeo, stringMat); str.position.y = 0.38;
        arm.add(handle, head, str);
        r.add(arm);
        r.position.set(0.2, 0.55, -0.05);   // in the right hand
        r.scale.setScalar(1.5);             // a little larger than life, to be seen from the camera
        return r;
    }
    function dropCast() { for (const f of figs) { f.group.parent?.remove(f.group); f.dispose(); } figs = []; castFor = ''; }
    function cast(game: number, board: Board, seat: number) {
        const gi = play.games.find((q) => q.id === game);
        // by side, not by place in players: after the host left, the one who stays is first there
        // but plays the side they had
        const humans = sidePeople(gi?.players ?? [play.myId], play.myId, seat);
        const key = `${game}:${humans.join(',')}`;
        if (key === castFor || !hall) return;
        dropCast();
        castFor = key;
        const lookOf = (id: number): CharacterLook => {
            if (id === play.myId) return savedLook() ?? DEFAULT_LOOK;
            const p = peers.get(id);
            return decodeLook(p?.look) ?? lookFromSeed(p?.name ?? String(id));
        };
        for (const t of [0, 1]) {
            const look = inKit(humans[t] !== undefined ? lookOf(humans[t]!) : lookFromSeed(`badminton-${board.id}-${t}`), t);
            const a = makeKullerAvatar(look, undefined, t * 0.3);
            const r = racket(t);
            a.group.add(r);
            hall.group.add(a.group);
            figs.push({ ...a, racket: r, px: 0, py: 0, speed: 0 });
        }
    }
    function open(board: Board) {
        const c = board.court!, built = buildHall();
        // the floor over the highest ground under the hall, so no grass comes through it
        const cs0 = Math.cos(c.yaw), sn0 = Math.sin(c.yaw);
        let y = -Infinity;
        for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
            const lx = (i / 2) * (HALL.len / 2), lz = (j / 2) * (HALL.wid / 2);
            const h = heightAt(c.x + lx * cs0 + lz * sn0, c.z - lx * sn0 + lz * cs0);
            if (h != null && h > y) y = h;
        }
        if (!Number.isFinite(y)) y = heightAt(c.x, c.z) ?? 0;
        built.group.position.set(c.x, y + 0.02, c.z);
        built.group.rotation.y = c.yaw;
        built.group.add(shuttle, shadow, ring);
        root.add(built.group);
        hall = { ...built, board };
        // the lamps light what is in the hall, by night too
        const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw), list = [];
        for (const x of [-8, 0, 8]) for (const z of [-4, 4]) list.push({ x: c.x + x * cs + z * sn, z: c.z - x * sn + z * cs, y: y + HALL.h - 0.4, r: 9, k: 0.9 });
        addLamps('badminton-hall', list);
    }
    function close() {
        if (!hall) return;
        dropCast();
        hall.group.remove(shuttle, shadow, ring);
        root.remove(hall.group);
        hall.dispose();
        hall = null;
        removeLamps('badminton-hall');
        courtView.on = false;
    }
    ctx.onUnmounted(() => { close(); [cork.geometry, skirtGeo, shadow.geometry, handleGeo, headGeo, stringGeo, ringGeo, dotGeo].forEach((x) => x.dispose()); ringMat.dispose(); });

    badEvents.on = (e, seat) => badSound(e, seat);
    let camX = 0, camInit = false;

    useTimedFrame('badminton', (_s, dt) => {
        const v = badFrame(Math.min(dt, 0.1), performance.now());
        if (!v) { if (hall) close(); camInit = false; return; }
        if (!hall || hall.board !== v.board) { close(); open(v.board); }
        const gi = play.games.find((q) => q.players.includes(play.myId) && q.kind === 'badminton');
        cast(gi?.id ?? -1, v.board, v.seat);
        draw(v.frame, dt, v.seat);
        const c = v.board.court!, y = hall!.group.position.y;
        const cs = Math.cos(c.yaw), sn = Math.sin(c.yaw);
        const at = (x: number, z: number) => ({ x: c.x + x * cs + z * sn, z: c.z - x * sn + z * cs });
        // a screen held upright (a phone): from behind our own end, the whole court up the screen;
        // the keys and the stick turn with it (`badView`)
        badView.upright = innerWidth / Math.max(1, innerHeight) < 0.95;
        if (badView.upright) {
            const d = v.seat === 0 ? 1 : -1;
            const ty = Math.max(-1.2, Math.min(1.2, v.frame.s.y * 0.3));
            camX = camInit ? camX + (ty - camX) * Math.min(1, dt * 2.5) : ty;
            camInit = true;
            const p = at(-d * (HALL.len / 2 - 0.4), camX), a = at(d * 0.6, camX * 0.8);
            courtView.pos.set(p.x, y + 4.8, p.z); courtView.at.set(a.x, y - 0.3, a.z);
            courtView.fov = 62; courtView.on = true;
            return;
        }
        // a screen held across: on the +y side by the wall, high, a little towards the shuttle
        const tx = Math.max(-3, Math.min(3, v.frame.s.x * 0.45));
        camX = camInit ? camX + (tx - camX) * Math.min(1, dt * 2.5) : tx;
        camInit = true;
        const p = at(camX, HALL.wid / 2 - 0.6), a = at(camX * 0.9, -0.6);
        courtView.pos.set(p.x, y + 5.2, p.z); courtView.at.set(a.x, y + 0.4, a.z);
        courtView.fov = 62; courtView.on = true;
    });

    let pulse = 0;
    function draw(f: Frame, dt: number, seat: number) {
        f.p.forEach((q, i) => {
            const fig = figs[i];
            if (!fig) return;
            const d = Math.hypot(q.x - fig.px, q.y - fig.py), sp = dt > 0 ? Math.min(10, d / dt) : 0;
            fig.speed += (sp - fig.speed) * Math.min(1, dt * 10);
            fig.px = q.x; fig.py = q.y;
            fig.group.position.set(q.x, 0, q.y);
            fig.group.rotation.y = -q.face - Math.PI / 2;
            fig.update(dt, fig.speed, fig.speed > 3 ? 'run' : fig.speed > 0.3 ? 'walk' : 'idle', 0);
            // the swing: back over the shoulder, then through
            const arm = fig.racket.children[0]!;
            const k = q.swing < 0 ? -1 : Math.min(1, q.swing / 0.3);
            arm.rotation.x = k < 0 ? -0.5 : -1.6 + k * 2.6;
            arm.rotation.z = q.hard ? -0.2 : 0.1;
        });
        const s = f.s;
        shuttle.position.set(s.x, s.h + 0.05, s.y);
        // the cork leads: point the skirt back along the way it flies
        const v = new Vector3(s.x - prev.x, s.h - prev.y, s.y - prev.z);
        if (v.lengthSq() > 1e-6 && s.h > 0.02) shuttle.quaternion.setFromUnitVectors(UP, v.normalize());
        else if (s.h <= 0.02) shuttle.rotation.set(0, 0, Math.PI / 2);
        prev.set(s.x, s.h, s.y);
        shadow.position.set(s.x, 0.015, s.y);
        shadow.visible = s.h > 0.03;
        const l = f.land;
        ring.visible = !!l && s.live && s.h > 0.15;
        if (l) {
            pulse += dt * 5;
            const mine = s.last !== seat;
            ring.position.set(l.x, 0.02, l.y);
            ring.scale.setScalar(mine ? 1 + Math.sin(pulse) * 0.12 : 0.7);
            ringMat.color.set(mine ? '#ffe27a' : '#ffffff');
            ringMat.opacity = mine ? 0.9 : 0.35;
        }
    }

    return () => <primitive object={root} />;
});
