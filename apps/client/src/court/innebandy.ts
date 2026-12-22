import * as T from 'three';
import { INNEBANDY, type TeamEvent } from '@elmhood/sports';
import { Model, pine } from '../world/model.ts';
import { print } from '../games/table/print.ts';
import { indoor } from './indoor.ts';
import { synth } from '../ambience/synth.ts';
import type { Pitch } from './pitch.ts';
import './innebandy.css';

const { hiss, tone } = synth({ tone: .003, hiss: .002 });
function clack(e: TeamEvent) {
    if (e.k !== 'shot' && e.k !== 'take' && e.k !== 'pass' && e.k !== 'tackle') return false;
    const gain = e.k === 'shot' ? .52 : e.k === 'take' ? .11 : .32;
    const pitch = e.k === 'tackle' ? 510 : 1160;
    hiss(.045, gain, 3400, 1.8);
    tone(pitch, .048, gain, 'triangle', 0, .6);
    tone(pitch * 1.7, .027, gain * .65, 'sine');
    tone(pitch, .115, gain * .17, 'triangle', .054, .78);
    return true;
}

function vinyl() {
    return print(1024, 640, g => {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, 1024, 640);
        g.translate(8, 8);
        const sheen = g.createLinearGradient(0, 0, 0, 624);
        sheen.addColorStop(0, '#125366');
        sheen.addColorStop(.28, '#329ba5');
        sheen.addColorStop(.78, '#217d91');
        sheen.addColorStop(1, '#134863');
        g.fillStyle = sheen;
        g.fillRect(0, 0, 1008, 624);
        for (let x = 0; x < 1008; x += 84) {
            g.fillStyle = '#00172924';
            g.fillRect(x, 0, 1, 624);
            for (let j = 0; j < 5; j++) {
                g.fillStyle = '#ddffff08';
                g.fillRect(x + 6 + j * 4, 30 + j * 13, 72 - j * 8, 230 - j * 26);
            }
        }
        for (let i = 0; i < 18000; i++) {
            g.fillStyle = i % 2 ? '#faffff13' : '#022c4415';
            g.fillRect(Math.random() * 996, Math.random() * 622, i % 12, 1);
        }
        g.fillStyle = '#00173842';
        for (const x of [90, 918]) {
            g.beginPath(); g.arc(x, 312, 59, 0, Math.PI * 2); g.fill();
        }
        g.fillStyle = '#afffe738';
        g.textAlign = 'center'; g.font = 'italic 900 29px sans-serif';
        g.fillText('PARADISSKOLAN', 504, 567);
        g.font = 'bold 19px sans-serif';
        g.fillText('Ä L M H U L T', 504, 594);
    });
}

function gym() {
    const m = new Model();
    m.block('#142637', [0, -.2, 0], [42, .32, 24]);
    m.block('#452924', [0, 1, -6.5], [38, 2.2, .2]);
    for (let i = -85; i <= 85; i++) {
        m.block(['#d79359', '#bf7146', '#f4b779'][Math.abs(i % 3)]!, [i * .22, 1, -6.34], [.195, 2, .16]);
    }
    for (let i = -9; i <= 9; i++) {
        const x = i * 2;
        pine(m, x, 0, -9 - Math.cos(i), 4.7 + Math.sin(i * 7) * 1.5);
        m.block('#25344b', [x, 3, -6.4], [.12, 6, .16]);
        m.block('#ffa854', [x, 1, -6.2], [.18, 2, .24]);
        m.block('#fff4ca', [x, 1.7, -6.03], [.1, .52, .12]);
        if (Math.abs(i) > 4) continue;
        m.block('#864234', [x, .21, -5.68], [1.95, .38, .68]);
        m.block('#edac6a', [x, .44, -5.68], [1.95, .09, .7]);
        m.block('#ffc481', [x, .82, -6.04], [1.95, .12, .43]);
    }
    for (const h of [2, 3.6, 5.2]) m.block('#29394b', [0, h, -6.3], [38, .12, .19]);
    for (const s of [-1, 1]) {
        for (let j = 0; j < 5; j++) {
            const x = s * (10.4 + j * .68), y = j * .34;
            m.block('#27445a', [x, y / 2, -.5], [.68, y + .32, 10]);
            m.block('#cb8252', [x, y + .18, -.5], [.66, .08, 10]);
            for (let k = -5; k < 5; k++) {
                m.block((j + k) % 3 ? '#183652' : '#308594', [x, y + .38, k], [.42, .32, .78], [0, 0, -s * .15]);
            }
        }
    }
    return m.mesh();
}

function blade() {
    const m = new Model();
    m.stick('#f8ffff', [.2, .8, -.14], [.14, .06, -.55], .024);
    m.stick('#112438', [.2, .8, -.14], [.18, .58, -.26], .035);
    for (const y of [.022, .093]) {
        m.stick('#5affca', [.15, y, -.55], [-.13, y, -.57], .02);
        m.stick('#5affca', [-.13, y, -.57], [-.21, y + .04, -.53], .02);
    }
    for (let j = -2; j < 3; j++) m.stick('#5affca', [j * .066, .02, -.56], [j * .066, .09, -.56], .014);
    return m.mesh();
}

export function room(gl: T.WebGLRenderer, town: T.Scene, pitch: Pitch) {
    return indoor(gl, town, pitch, INNEBANDY, vinyl(), gym(), blade(), clack);
}
