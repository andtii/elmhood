// The town court is borrowed for this view. The shot, glass, rim and moving net
// are the very same objects the people watching in the hall see.
import * as T from 'three';
import { BK_PAUSE_MS, BK_STEP_MS, BK_RIM_Y, bkSpot, bkToward, type BkCard } from '@elmhood/protocol';
import { serverNow } from '../net/clock.ts';
import { Parts, lit, material } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';
import { showRoom } from '../games/table/room.ts';
import { hoopLocal, rimZ, type Court } from './model.ts';

function fieldhouse(p: Parts, z: number) {
    const fixed = p.fixed, concrete = material('#20233e', 0, .85);
    const blue = material('#4942b0'), red = material('#ce3a42'), ivory = lit('#fff3cc');
    const strip = lit('#ff6a30'), violet = lit('#777dff');
    const map = print(2048, 768, g => {
        const wall = g.createLinearGradient(0, 0, 0, 768);
        wall.addColorStop(0, '#13142d'); wall.addColorStop(.7, '#33366e'); wall.addColorStop(1, '#161b37');
        g.fillStyle = wall; g.fillRect(0, 0, 2048, 768);
        for (let x = 0; x < 2048; x += 16) {
            g.fillStyle = '#08091a55'; g.fillRect(x, 0, 4, 768);
        }
        // Running tracks curling up from both ends of the stand.
        for (const side of [-1, 1]) {
            g.save(); g.translate(1024, 0); g.scale(side, 1);
            ['#ff4c29', '#ff9337', '#ffe6ad'].forEach((colour, i) => {
                const h = 530 + i * 36;
                g.lineWidth = 27; g.strokeStyle = colour; g.beginPath();
                g.moveTo(115, h); g.bezierCurveTo(560, h, 455, h - 344, 837, h - 344);
                g.lineTo(1050, h - 344); g.stroke();
            });
            g.restore();
        }
        g.textAlign = 'center'; g.fillStyle = '#fff4d6'; g.font = 'italic 900 79px Arial';
        g.fillText('H A G A N Ä S', 1024, 238);
        g.font = 'bold 27px Arial'; g.fillStyle = '#ff9143';
        g.fillText('Ä L M H U L T', 1024, 285);
        g.font = 'italic 900 126px Arial';
        g.fillText('01', 238, 416); g.fillText('02', 1810, 416);
    });
    const panel = new T.MeshBasicMaterial({ map });
    p.mesh(fixed, new T.PlaneGeometry(24, 9), panel, 0, z + 4, 4.5).rotation.y = Math.PI;
    p.box(fixed, concrete, 0, -6, -.09, 29, 34, .15);
    p.box(fixed, p.ink, 0, -6, 9.1, 26, 34, .2);
    for (const side of [-1, 1]) {
        const bank = p.place(fixed, new T.Group(), side * 12, 0, 0);
        bank.rotation.y = -side * Math.PI / 2;
        p.mesh(bank, new T.PlaneGeometry(24, 9), panel, 0, 0, 4.5);
        for (let row = 0; row < 6; row++) {
            const h = row * .5, depth = 3.6 - row * .57;
            p.box(bank, concrete, 0, depth, h, 24, .62, .5);
            p.box(bank, violet, 0, depth + .31, h + .19, 24, .03, .025);
            for (let j = -16; j <= 16; j++) {
                if (j % 7 === 0) continue;
                const m = (j + 16 + row) % 8 < 2 ? red : blue;
                p.box(bank, m, j * .68, depth, h + .32, .62, .46, .13);
                p.box(bank, m, j * .68, depth - .18, h + .54, .62, .1, .48).rotation.x = -.16;
            }
        }
        // Ribbed crash pads and the steel rail along the back of the court.
        p.box(fixed, p.dark, side * 6.55, z + 3.81, 1.77, 7.7, .07, .08);
        for (let i = 0; i < 7; i++) {
            const x = side * (3.4 + i * 1.24);
            p.box(fixed, blue, x, z + 3.84, .83, 1.22, .21, 1.64, .05);
            p.box(fixed, p.dark, x + .56, z + 3.81, .86, .05, .23, 1.78);
            p.box(fixed, strip, x, z + 3.72, 1.54, 1.2, .02, .036);
        }
        for (let k = -4; k <= 2; k++) {
            if (side > 0) p.box(fixed, p.dark, 0, k * 4, 8.44, 24, .2, .4);
            p.box(fixed, ivory, side * 5, k * 4, 8.15, 5, .47, .2);
        }
        p.box(fixed, strip, side * 7.7, -6, .035, .068, 27, .02);
        p.box(fixed, violet, side * 8.03, -6, .035, .1, 27, .02);
    }
    const key = new T.DirectionalLight('#ffedd6', 2.65);
    key.position.set(-4, 8, -6);
    p.scene.add(key, new T.HemisphereLight('#fff8ff', '#8274ca', 1.38));
    p.scene.background = new T.Color('#131327');
    p.batch();
}

export function room(gl: T.WebGLRenderer, town: T.Scene, court: Court) {
    const p = new Parts('#f19c70'), t = court.t, z = rimZ(t);
    fieldhouse(p, z);
    const trail = court.trail.material as T.PointsMaterial;
    trail.map = p.glow; trail.needsUpdate = true;
    const home = court.group.parent;
    p.scene.add(court.group);
    const camera = new T.PerspectiveCamera(49, 1, .04, 55);
    const restore = showRoom(gl, town, p.scene, camera, 1);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const shadow = p.mesh(p.scene, new T.PlaneGeometry(.85, .58), new T.MeshBasicMaterial({
        map: p.glow, color: '#140924', opacity: .8, transparent: true, depthWrite: false,
    }), 0, 0, .038);
    shadow.rotation.x = -Math.PI / 2;
    const pulse = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const wave = p.ring(p.scene, pulse, 0, z, BK_RIM_Y, .23, .017);
    let at = -1, age = 1, push = 0, lift = 0;
    const eye = new T.Vector3(), target = new T.Vector3();
    function draw(c: BkCard, spot: number, dt: number, deciding: boolean) {
        const shot = c.shot, ball = court.ball;
        const moving = ball.visible && !!shot, s = bkSpot(spot), [fx, fz] = bkToward(spot) as [number, number];
        const portrait = innerWidth < innerHeight;
        const k = 1 - Math.exp(-dt * 6);
        const chase = moving && !reduced.matches;
        // Follow the descent, never overtake the ball at release.
        const distance = Math.hypot(ball.position.x, ball.position.z - z);
        const follow = deciding ? T.MathUtils.clamp(1 - distance / Math.hypot(s.x, s.z), 0, 1) : 1;
        const elapsed = shot ? serverNow() - shot.at - shot.steps * BK_STEP_MS : 0;
        const linger = 1 - T.MathUtils.smoothstep(elapsed, 260, BK_PAUSE_MS - 300);
        push = !chase ? 0 : push + (follow * linger - push) * k;
        const back = (portrait ? 2 : 2.03) - .25 * push;
        const fraction = 1 - push * .48;
        hoopLocal(t, s.x * fraction - fx * back, 2.84 + .98 * push, s.z * fraction - fz * back, eye);
        hoopLocal(t, 0, BK_RIM_Y - .26, 0, target);
        lift = !chase ? 0 : lift + (T.MathUtils.clamp((ball.position.y - BK_RIM_Y) * .48, -.25, .95) * linger - lift) * k;
        target.y += lift;
        camera.aspect = innerWidth / innerHeight;
        camera.fov = (portrait ? 65 : 52) + push * 4;
        camera.position.copy(eye);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        shadow.visible = moving;
        shadow.position.set(ball.position.x, .04, ball.position.z);
        if (shot && shot.at !== at && !deciding) {
            at = shot.at; age = moving ? 0 : 1;
            pulse.color.set(shot.made ? '#96ffca' : '#ff6339');
        }
        age += dt;
        wave.visible = !reduced.matches && age < .36;
        wave.scale.setScalar(1 + age * 5);
        pulse.opacity = Math.max(0, 1 - age / .36);
        court.trail.visible = moving && !reduced.matches;
    }
    return { draw, dispose() {
        restore();
        trail.map = null; trail.needsUpdate = true;
        court.group.removeFromParent();
        home?.add(court.group);
        p.dispose();
    } };
}
