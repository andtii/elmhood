import * as T from 'three';
import { HOCKEY, type TeamEvent } from '@elmhood/sports';
import { Model } from '../world/model.ts';
import { halo, print } from '../games/table/print.ts';
import { synth } from '../ambience/synth.ts';
import { indoor } from './indoor.ts';
import type { Pitch } from './pitch.ts';
import type { Frame } from './frame.ts';
import './hockey.css';

const { hiss, tone } = synth({ tone: .004, hiss: .003 });
function slap(e: TeamEvent) {
    switch (e.k) {
        case 'shot':
            hiss(.08, .68, 1600, 1);
            tone(320, .12, .68, 'triangle', 0, .3);
            hiss(.23, .14, 820, 1, .07);
            break;
        case 'pass': case 'take':
            tone(670, .046, e.k === 'pass' ? .35 : .14, 'triangle', 0, .45);
            break;
        case 'save': case 'tackle':
            tone(140, .15, .41, 'sine', 0, .45);
            hiss(.19, .45, 870, 1.5);
            break;
        case 'goal':
            for (const f of [108, 144, 217]) tone(f, 1.15, .17, 'sawtooth');
            hiss(1.7, .45, 730, .7, .08, .18);
            break;
        default: return false;
    }
    return true;
}

function iceSheet() {
    return print(2048, 1280, g => {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 2048, 1280);
        g.translate(16, 16);
        g.scale(2, 2);
        g.fillStyle = '#84a6d9';
        g.fillRect(0, 0, 1008, 624);
        for (const x of [165, 504, 843]) {
            const light = g.createRadialGradient(x, 312, 22, x, 312, 360);
            light.addColorStop(0, '#f4fcff'); light.addColorStop(.7, '#c6e8ffe0'); light.addColorStop(1, '#bbdbff00');
            g.fillStyle = light; g.fillRect(0, 0, 1008, 624);
        }
        for (let i = 0; i < 13; i++) {
            for (const y of [65, 495]) {
                g.fillStyle = '#ffffff46';
                g.fillRect(40 + 75 * i, y, 22, 62);
            }
        }
        g.textAlign = 'center';
        g.fillStyle = '#174d905f';
        g.font = 'italic 900 39px sans-serif'; g.fillText('DIÖ', 504, 308);
        g.font = 'bold 12px sans-serif'; g.fillText('I S H A L L', 504, 332);
        for (let i = 0; i < 4400; i++) {
            const a = i * 2.4;
            g.strokeStyle = i % 3 ? '#ffffff38' : '#2c628519';
            g.lineWidth = .55;
            g.beginPath();
            g.arc(Math.random() * 1008, Math.random() * 624, 17 + Math.random() * 73, a, a + .78);
            g.stroke();
        }
        g.fillStyle = '#fff'; g.fillRect(-8, -8, 7, 7);
    });
}

function arena(pitch: Pitch) {
    const m = new Model(), { len, wid } = pitch.court;
    m.block('#101d39', [0, -.26, 0], [len + 26, .38, wid + 28]);
    for (const sign of [-1, 1]) {
        const x = sign * (len / 2 + 2);
        m.block('#203363', [x, 1.4, 0], [.45, 3.2, wid + 6]);
        for (let j = -6; j <= 6; j++) {
            m.block('#425582', [x - sign * .3, 1.4, j * 2], [.17, 3.2, .14]);
            m.block('#95eaff', [x - sign * .4, 2.45, j * 2], [.11, .13, 1.84]);
        }
    }
    for (let row = 0; row < 7; row++) {
        const z = -wid / 2 - 2.6 - row * .95, y = row * .43;
        m.block('#13294f', [0, y, z], [len + 10, .62, 1]);
        for (let i = -32; i <= 32; i++) {
            if (i % 9 === 0) continue;
            const colour = (i + row) % 4 ? '#244482' : '#36619a';
            m.block(colour, [i * .94, y + .48, z], [.84, .23, .6]);
            m.block(colour, [i * .94, y + .76, z - .28], [.84, .62, .16], [-.16, 0, 0]);
            // Distant spectators in the same static mesh as the seating.
            const seat = Math.abs(i * 83 + row * 137);
            if (seat % 13 < 4) {
                const coat = ['#b52f45', '#46528c', '#348cba', '#f7be55'][seat % 4]!;
                m.add(new T.CylinderGeometry(.23, .28, .71, 6), coat, [i * .94, y + .96, z]);
                m.add(new T.IcosahedronGeometry(), seat % 3 ? '#cd9573' : '#804930', [i * .94, y + 1.4, z + .03], [.22, .23, .22]);
                m.add(new T.IcosahedronGeometry(), '#202b48', [i * .94, y + 1.54, z], [.24, .16, .24]);
            }
        }
    }
    for (let i = -14; i <= 14; i++) {
        m.block('#d4f7ff', [i * 2, .45, -wid / 2 - 2], [1.86, .16, .15]);
        m.block('#82adcd', [i * 2, 1.16, -wid / 2 - .24], [.055, 2.22, .08]);
    }
    for (const side of [-1, 1]) {
        for (let i = 0; i < 10; i++) {
            const x = side * (11.4 + i * .93);
            m.block(i % 3 ? '#185ba0' : '#c3284b', [x, .54, -wid / 2 + .015], [.65, .73, .02], [0, 0, -.34]);
        }
    }
    return m.mesh();
}

function stick() {
    const m = new Model();
    m.stick('#182139', [.18, .99, -.1], [.11, .065, -.77], .038);
    m.stick('#f2f2eb', [.18, .99, -.1], [.17, .84, -.21], .044);
    m.block('#171d31', [-.08, .065, -.785], [.45, .113, .065]);
    m.block('#c63f42', [-.21, .065, -.785], [.06, .12, .07]);
    return m.mesh();
}

export function room(gl: T.WebGLRenderer, town: T.Scene, pitch: Pitch) {
    const view = indoor(gl, town, pitch, HOCKEY, iceSheet(), arena(pitch), stick(), slap);
    const spray = new Model();
    for (let i = 0; i < 18; i++) {
        spray.oval('#ffffff', [i / 15, .06 + (i % 5) * .064, Math.sin(i * 5) * i * .023], [.08, .046, .044]);
    }
    const snow = spray.mesh();
    const lamp = new T.Mesh(new T.PlaneGeometry(7, 7).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ map: halo(), color: '#ff0038', transparent: true, depthWrite: false }));
    lamp.visible = snow.visible = false;
    pitch.field.add(snow, lamp);
    let age = 1, speed = 0, player = -1;
    return {
        ...view,
        skid(f: Frame, mine: number, dt: number) {
            const p = f.p[mine];
            age += dt;
            const v = p ? Math.hypot(p.vx, p.vy) : 0;
            if (p && mine === player && age > .5 && speed > 4 && speed - v > dt * 10) {
                hiss(.22, .23, 3700, 1.4);
                snow.position.set(p.x, .02, p.y);
                snow.rotation.y = -Math.atan2(p.vy, p.vx);
                age = 0;
            }
            player = mine; speed = v;
            snow.visible = age < .32 && !view.fx.reduced;
            if (snow.visible) snow.scale.set(1 + age * 5, 1 - age * 3, 1 + age * 2);
            lamp.visible = f.phase === 'goal' && !view.fx.reduced;
            if (lamp.visible) lamp.position.set(Math.sign(f.ball.x) * (pitch.court.len / 2 - HOCKEY.goalLine), .022, 0);
        },
        dispose() {
            pitch.field.remove(snow, lamp);
            snow.geometry.dispose(); snow.material.dispose();
            lamp.geometry.dispose(); lamp.material.map?.dispose(); lamp.material.dispose();
            view.dispose();
        },
    };
}
