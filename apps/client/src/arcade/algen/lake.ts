import * as T from 'three';
import { rng } from '../games/kit.ts';
import { Model, pine } from './models.ts';

// Distant painted layers stay still as the moose moves in the foreground.
export function dusk() {
    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = 1000;
    const c = canvas.getContext('2d')!,
        r = rng(712);
    const sky = c.createLinearGradient(0, 0, 0, 1000);
    for (const [i, col] of ['#5568ac', '#f28786', '#ffce7e', '#ef9d86', '#325582', '#123956'].entries()) sky.addColorStop(i / 5, col);
    c.fillStyle = sky;
    c.fillRect(0, 0, 1800, 1000);
    const sun = c.createRadialGradient(1140, 354, 90, 1140, 354, 395);
    sun.addColorStop(0, '#ffec93');
    sun.addColorStop(1, '#ffb45800');
    c.fillStyle = sun;
    c.fillRect(0, 0, 1800, 1000);
    c.fillStyle = '#fffbcc';
    c.beginPath();
    c.arc(1140, 354, 111, 0, Math.PI * 2);
    c.fill();
    for (let i = 0; i < 80; i++) {
        c.fillStyle = '#fffbc749';
        c.beginPath();
        c.ellipse(r() * 1800, r() * 430, 15 + r() * 141, 1 + r() * 5, 0, 0, 7);
        c.fill();
    }
    for (const [j, col] of ['#c37880', '#9d627d', '#714f74', '#483e65', '#253858'].entries()) {
        c.fillStyle = col;
        const base = 506 + j * 34;
        for (let x = 0; x < 1800; x += 3) {
            const y =
                base -
                (0.2 + Math.abs(x - 1140) / 905) *
                    (140 + 67 * Math.sin(x * 0.008 + j * 2) + 42 * Math.sin(x * 0.015 + j) + 12 * Math.cos(x * 0.046)) +
                r() * 6;
            c.fillRect(x, y, 3, base - y);
            if (j > 1) {
                const h = r() * 16 * (j - 1);
                c.beginPath();
                c.moveTo(x - 7, y + 6);
                c.lineTo(x, y - h);
                c.lineTo(x + 7, y + 6);
                c.fill();
            }
        }
        c.globalAlpha = 0.35;
        for (let x = 0; x < 1800; x += 7) c.fillRect(x, base, 7, r() * 23);
        c.globalAlpha = 1;
    }
    for (let i = 0; i < 1200; i++) {
        c.fillStyle = i % 3 ? '#ffc69a54' : '#f9efc94a';
        c.fillRect(r() * 1800, 515 + r() * 480, r() * 52, 1 + r() * 3);
    }
    for (let i = 0; i < 6; i++) {
        const x = 915 + r() * 144,
            y = 169 + r() * 112;
        c.strokeStyle = '#693f5b';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(x - 13, y - 5);
        c.quadraticCurveTo(x - 3, y - 5, x, y);
        c.quadraticCurveTo(x + 4, y - 8, x + 13, y - 10);
        c.stroke();
    }
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    return texture;
}

export function lake() {
    const m = new Model(),
        r = rng(502);
    for (let i = 0; i < 950; i++) {
        const x = r() * 50 - 25,
            z = r() * 32 - 16;
        if (Math.abs(x) < 6.65 && Math.abs(z) < 7.65) continue;
        m.block(['#2fa9ad', '#48c2bc', '#79d4c6', '#2592a3'][i % 4]!, [x, -0.55, z], [0.12 + r() * 0.63, 0.01, 0.028 + r() * 0.056]);
    }
    for (const s of [-1, 1]) {
        for (let i = 0; i < 85; i++) {
            const x = s * (9.6 + r() * 12 + Math.sin(i) * 1.3),
                z = r() * 26 - 13;
            m.oval('#295654', [x, -0.63, z], [1.24, 0.5, 1.15]);
            m.oval('#488946', [x, -0.34, z], [1.14, 0.36, 1.1]);
            pine(m, x, 0, z, 1.3 + r() * 3);
        }
        for (let i = 0; i < 36; i++) {
            const x = s * (7.1 + r() * 2),
                z = r() * 21 - 10;
            m.add(new T.CylinderGeometry(0.19, 0.2, 0.04, 8), '#54ae64', [x, -0.51, z]);
            if (i % 4 === 0) m.oval('#ffbbcf', [x, -0.44, z], [0.106, 0.094, 0.106]);
        }
    }
    for (let i = 0; i < 14; i++) m.block(i % 2 ? '#c98654' : '#df9f69', [7.29, -0.19, 3 + i * 0.268], [1.55, 0.18, 0.24]);
    for (const x of [6.68, 7.92])
        for (const z of [3, 4.7, 6.45]) m.add(new T.CylinderGeometry(0.104, 0.12, 0.87, 7), '#864933', [x, -0.24, z]);
    return m.mesh();
}

export function skiff() {
    const m = new Model();
    m.oval('#ad4925', [0, 0, 0], [0.45, 0.24, 1.08]);
    m.oval('#73331e', [0, 0.12, 0], [0.36, 0.16, 0.89]);
    for (const z of [-0.48, 0, 0.48]) m.block('#ffc179', [0, 0.275, z], [0.65, 0.054, 0.15]);
    for (const s of [-1, 1]) {
        m.stick('#fca054', [0, 0.37, -0.29], [s * 0.73, 0.15, 0.39], 0.035);
        m.oval('#ffe3a2', [s * 0.74, 0.16, 0.42], [0.094, 0.045, 0.22], [0, s * 0.7, 0]);
    }
    return m.mesh();
}
