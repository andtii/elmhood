// The match's arena: Haganäs' court (the very one of the shooting game, basket/model.ts) laid out from
// the side, under night lights, with a full stand behind it that rises for a basket, a running light
// ribbon. x along the court, z across it, the camera's side is +z.
import * as T from 'three';
import { Court } from '../basket/model.ts';
import { HOOP_KITS } from '../court/sides.ts';
import { Parts, lit, material } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';

const ROWS = 7, ACROSS = 46, BACK = -9.9;
const SHIRTS = ['#1cc9b7', '#7fe0d4', '#6a2fc9', '#a783e8', '#f3f0e6', '#ffb45c', '#c9405e'];

function ribbon() {
    const map = print(2048, 64, g => {
        g.fillStyle = '#1a0b2b'; g.fillRect(0, 0, 2048, 64);
        g.font = 'italic 900 44px Arial'; g.textBaseline = 'middle';
        ['HAGANÄS', '3 MOT 3', 'ÄLMHULT', 'SPORTHALLEN'].forEach((word, i) => {
            g.fillStyle = i % 2 ? '#7fb8ff' : '#ffa14f';
            g.fillText(word, 40 + i * 512, 35);
            g.fillStyle = '#ffffff40'; g.fillRect(490 + i * 512, 12, 5, 40);
        });
    });
    map.wrapS = T.RepeatWrapping;
    map.repeat.x = 2;
    return map;
}

function wall() {
    return print(1024, 256, g => {
        const sky = g.createLinearGradient(0, 0, 0, 256);
        sky.addColorStop(0, '#0d0820'); sky.addColorStop(.6, '#2a1545'); sky.addColorStop(1, '#3a1d52');
        g.fillStyle = sky; g.fillRect(0, 0, 1024, 256);
        for (let i = 0; i < 9; i++) {
            const x = 64 + i * 112, beam = g.createLinearGradient(0, 0, 0, 230);
            beam.addColorStop(0, i % 2 ? '#ffb06a55' : '#88b8ff50'); beam.addColorStop(1, '#ffffff00');
            g.fillStyle = beam; g.beginPath(); g.moveTo(x - 7, 0); g.lineTo(x + 7, 0); g.lineTo(x + 78, 230); g.lineTo(x - 78, 230); g.fill();
        }
    });
}

export function arena() {
    const p = new Parts('#ffd0a0'), root = p.fixed;
    p.scene.background = new T.Color('#0d0820');
    const key = new T.DirectionalLight('#fff1dc', 2.3);
    key.position.set(5, 13, 8);
    p.scene.add(key, new T.HemisphereLight('#f4ecff', '#a77a5c', 1.75));

    // the court, whole: its group stands on the middle of the half with side 0's hoop
    const court = new Court({ x: 0, y: 0, z: 0, yaw: 0, length: 14, width: 15 });
    court.group.rotation.y = Math.PI / 2;
    court.group.position.x = 7;
    for (const ring of court.spots) ring.visible = false;
    court.held.visible = false;
    court.ball.removeFromParent();
    court.trail.visible = false;
    p.scene.add(court.group);

    const plum = material('#2b1740', 0, .8), dark = material('#1a0e2b', 0, .9), step = material('#3b2255', 0, .85);
    const ends = HOOP_KITS.map((k) => lit(k.shirt));
    p.box(root, plum, 0, 0, -.1, 70, 50, .18);
    p.box(root, ends[0]!, 7.6, 8.75, .004, 15, .07, .012);
    p.box(root, ends[1]!, -7.6, 8.75, .004, 15, .07, .012);
    for (let row = 0; row < ROWS; row++) p.box(root, row % 2 ? step : dark, 0, BACK - .45 - row * .95, .2 + row * .33, 44, .96, .5 + row * .66);
    p.mesh(root, new T.PlaneGeometry(76, 19), new T.MeshBasicMaterial({ map: wall() }), 0, BACK - ROWS * .95 - 2, 8);
    const strip = ribbon();
    p.mesh(p.scene, new T.PlaneGeometry(44, .62), new T.MeshBasicMaterial({ map: strip }), 0, BACK + .1, .48);
    p.batch();

    // the people in the stand: a body and a head each, two draw calls
    const count = ROWS * ACROSS, body = new T.InstancedMesh(new T.CapsuleGeometry(.24, .42, 3, 8), new T.MeshLambertMaterial(), count);
    const head = new T.InstancedMesh(new T.SphereGeometry(.19, 8, 6), new T.MeshLambertMaterial(), count);
    const seats: { x: number; y: number; z: number; beat: number; side: number }[] = [];
    const colour = new T.Color(), at = new T.Matrix4();
    for (let i = 0; i < count; i++) {
        const row = Math.floor(i / ACROSS), n = i % ACROSS, r = Math.sin(i * 12.9898) * 43758.5453, f = r - Math.floor(r);
        const x = (n - (ACROSS - 1) / 2) * .92 + (f - .5) * .3;
        // here and there an empty seat, and an aisle down the middle of each half
        const away = f > .9 || Math.abs(Math.abs(x) - 10) < .6;
        seats.push({ x, y: away ? -20 : .78 + row * .66, z: BACK - .45 - row * .95, beat: f * 6.28, side: x > 0 ? 0 : 1 });
        body.setColorAt(i, colour.set(SHIRTS[Math.floor(f * 97) % SHIRTS.length]!));
        head.setColorAt(i, colour.set(['#f1c7a1', '#d9a173', '#8d5a3b', '#f6d7bd'][Math.floor(f * 53) % 4]!).multiplyScalar(.9));
    }
    function stand(time: number, hype: number, side: number) {
        seats.forEach((s, i) => {
            const mine = side < 0 || s.side === side ? 1 : .25;
            const up = Math.abs(Math.sin(time * 9 + s.beat)) * hype * mine * .42 + Math.sin(time * 1.6 + s.beat) * .015;
            body.setMatrixAt(i, at.makeTranslation(s.x, s.y + up, s.z));
            head.setMatrixAt(i, at.makeTranslation(s.x, s.y + .58 + up * 1.08, s.z));
        });
        body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
    }
    stand(0, 0, -1);
    body.frustumCulled = head.frustumCulled = false;
    p.scene.add(body, head);

    return {
        parts: p, court, stand,
        run(dt: number) { strip.offset.x = (strip.offset.x + dt * .018) % 1; },
        dispose() { court.dispose(); body.dispose(); head.dispose(); p.dispose(); },
    };
}
