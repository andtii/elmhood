import * as T from 'three';
import { badminton as B } from '@elmhood/sports';
import { showRoom } from '../games/table/room.ts';
import { build } from './hall.ts';
import { badEvents, badSeats, badView } from './session.ts';
import { badSound } from './sound.ts';
import { BoxGeometry, CircleGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { decodeLook, lookFromSeed, type Board, type CharacterLook } from '@elmhood/protocol';
import { play } from '../games/state.ts';
import { peers } from '../net/net.ts';
import { makeKullerAvatar } from '../kuller/avatar.ts';
import { DEFAULT_LOOK, savedLook } from '../kuller/look.ts';
import { inKit } from '../court/Court.tsx';
type Fig = ReturnType<typeof makeKullerAvatar> & { racket: Group; px: number; py: number; speed: number };

const lookOf = (id: number): CharacterLook => {
    if (id === play.myId) return savedLook() ?? DEFAULT_LOOK;
    const p = peers.get(id);
    return decodeLook(p?.look) ?? lookFromSeed(p?.name ?? String(id));
};

export function room(gl: T.WebGLRenderer, town: T.Scene, board: Board) {
    const parts = build(), hall = { group: parts.scene };
    const camera = new T.OrthographicCamera(-9, 9, 5, -5, .1, 80);
    const restore = showRoom(gl, town, parts.scene, camera, 1);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const UP = new Vector3(0, 1, 0);
    const cork = new Mesh(new SphereGeometry(0.079, 10, 8), new MeshStandardMaterial({ color: '#f1e7d0', roughness: 0.6 }));
    const skirtGeo = new ConeGeometry(0.12, 0.19, 12, 1, true).translate(0, -0.095, 0);
    const skirt = new Mesh(skirtGeo, new MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, side: 2 }));
    const shuttle = new Group();
    // the cork at the group's origin, the skirt opening towards -y: the group's +y is the way it flies
    shuttle.add(cork, skirt);
    const shadow = new Mesh(new CircleGeometry(.13, 16).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
    // where the shuttle comes down: a ring on the floor to run to, yellow when it comes to us
    const ringGeo = new TorusGeometry(0.55, .056, 6, 32).rotateX(-Math.PI / 2);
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
    function cast() {
        const humans = badSeats.who, key = humans.join(',') || 'bot';
        if (key === castFor) return;
        dropCast();
        castFor = key;
        for (const t of [0, 1]) {
            const look = inKit(humans[t] ? lookOf(humans[t]!) : lookFromSeed(`badminton-${board.id}-${t}`), t);
            const a = makeKullerAvatar(look, undefined, t * 0.3);
            const r = racket(t);
            a.group.add(r);
            hall.group.add(a.group);
            figs.push({ ...a, racket: r, px: 0, py: 0, speed: 0 });
        }
    }
    parts.scene.add(shadow, ring, shuttle);
    const feet = [0, 1].map(() => {
        const foot = shadow.clone();
        foot.scale.set(3.8, 2.4, 1);
        parts.scene.add(foot);
        return foot;
    });
    const tail = Array.from({ length: 8 }, (_, i) => parts.flare(parts.scene, '#fff5cb', 0, 0, 0, .48 - i * .04));
    const flash = parts.ring(parts.scene, new MeshBasicMaterial({ color: '#ffc567', transparent: true }), 0, 0, 0, .5, .03);
    let pan = 0, pulse = 0, me = 0, rally = 0;
    badEvents.on = (k, side) => badSound(k, side === me);

    function draw(f: B.Badminton, dt: number, seat: number) {
        me = seat;
        cast();
        const aspect = innerWidth / innerHeight, d = B.endDir(seat);
        badView.upright = aspect < 1;
        const portrait = badView.upright;
        const half = portrait ? Math.max(7.7, 3.65 / aspect) : Math.max(5.4, 9.1 / aspect);
        const target = reduced.matches ? 0 : portrait ? f.y * .08 : f.x * .09;
        pan += (target - pan) * (1 - Math.exp(-dt * 3.2));
        camera.top = half; camera.bottom = -half; camera.left = -half * aspect; camera.right = half * aspect;
        if (portrait) {
            camera.position.set(-18 * d, 21, pan);
            camera.lookAt(0, 1.15, pan);
        } else {
            camera.position.set(pan + 2.2, 12, 18);
            camera.lookAt(pan, 1.74, 0);
        }
        camera.updateProjectionMatrix();
        f.p.forEach((q, i) => {
            const fig = figs[i]!;
            const stride = Math.hypot(q.x - fig.px, q.y - fig.py);
            fig.speed += (Math.min(8, stride / Math.max(dt, .001)) - fig.speed) * Math.min(1, dt * 12);
            fig.px = q.x; fig.py = q.y;
            const swing = q.swing / .32, hard = q.shot === B.SMASH;
            const jump = hard ? Math.sin(swing * Math.PI) * .63 : 0;
            fig.group.scale.setScalar(1.17);
            fig.group.position.set(q.x, .03 + jump, q.y);
            feet[i]!.position.set(q.x, .04, q.y);
            fig.group.rotation.y = -B.endDir(i) * Math.PI / 2;
            fig.update(dt, fig.speed, fig.speed > 3 ? 'run' : fig.speed > .3 ? 'walk' : 'idle', 0);
            const arm = fig.racket.children[0]!;
            arm.rotation.x = -.52 + Math.sin(swing * 5) * (hard ? 1.8 : 1);
            arm.rotation.z = hard ? -.22 : .12;
        });
        const pos = shuttle.position;
        pos.set(f.x, f.h + .1, f.y);
        const v = new Vector3().subVectors(pos, prev);
        if (v.lengthSq() > .000001) shuttle.quaternion.setFromUnitVectors(UP, v.normalize());
        prev.copy(pos);
        shadow.position.set(f.x, .04, f.y);
        const mine = f.last !== seat, shot = f.p[f.last]!.shot;
        ring.visible = f.phase === B.PLAYING;
        ring.position.set(f.tx, .055, f.ty);
        ring.scale.setScalar(mine ? 1.38 - .6 * f.time / f.duration : .75);
        ringMat.color.set(mine ? '#ffe046' : '#b4f7f4');
        ringMat.opacity = mine ? 1 : .45;
        if (rally !== f.rally) {
            rally = f.rally;
            pulse = .29;
            flash.position.set(f.ox, f.oh, f.oy);
            flash.quaternion.copy(camera.quaternion);
        }
        pulse -= dt;
        flash.visible = !reduced.matches && pulse > 0 && ring.visible;
        flash.scale.setScalar((.32 - pulse) * (shot === B.SMASH ? 7 : 4));
        flash.material.opacity = Math.max(0, pulse * 3);
        const point = flightPoint;
        point.ox = f.ox; point.oy = f.oy; point.oh = f.oh;
        point.tx = f.tx; point.ty = f.ty; point.duration = f.duration; point.drag = f.drag; point.lift = f.lift;
        tail.forEach((s, i) => {
            s.visible = ring.visible && !reduced.matches;
            const u = Math.max(0, f.time - .016 * (i + 1));
            point.flight(u);
            s.position.set(point.x, point.h + .1, point.y);
            s.material.color.set(shot === B.SMASH ? '#ff9c36' : '#c1ffff');
        });
    }
    const flightPoint = new B.Badminton(1);
    return { draw, dispose() {
        restore(); badEvents.on = () => {};
        dropCast(); parts.dispose();
        handleGeo.dispose(); headGeo.dispose(); stringGeo.dispose();
        handleMat.dispose(); headMats.forEach(m => m.dispose()); stringMat.dispose();
    } };
}
