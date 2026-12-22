import * as T from 'three';
import { badminton as B } from '@elmhood/sports';
import { Parts, material, lit } from '../games/table/parts.ts';
import { print } from '../games/table/print.ts';
import { timber } from '../games/table/room.ts';

// One continuous print behind the glazing. Three ridges of spruce recede into evening mist.
function dusk() {
    return print(2048, 512, g => {
        const sky = g.createLinearGradient(0, 0, 0, 430);
        sky.addColorStop(0, '#385270'); sky.addColorStop(.55, '#f89976'); sky.addColorStop(1, '#ffe6ad');
        g.fillStyle = sky; g.fillRect(0, 0, 2048, 512);
        g.fillStyle = '#fff1b1'; g.beginPath(); g.arc(1385, 245, 55, 0, 7); g.fill();
        ['#966067', '#344756', '#0d3036'].forEach((col, j) => {
            g.fillStyle = col;
            for (let x = 0; x < 2070; x += 9 + j * 7) {
                const y = 316 + j * 77 + Math.sin(x / 175 + j) * 47;
                const h = (1 + Math.cos(x * 13.41) * .52) * (58 + j * 47);
                g.fillRect(x - 15, y, 34, 512);
                for (let k = 0; k < 5; k++) {
                    const t = y - h + k * h * .16, w = h * (.061 + k * .023);
                    g.beginPath(); g.moveTo(x, t); g.lineTo(x - w, t + h * .39);
                    g.lineTo(x + w, t + h * .39); g.fill();
                }
            }
        });
    });
}

export function build() {
    const p = new Parts('#ffc993'), root = p.fixed;
    p.scene.background = new T.Color('#102831');
    const sun = new T.DirectionalLight('#ffdfaa', 2.25);
    sun.position.set(6, 8, -4);
    p.scene.add(sun, new T.HemisphereLight('#fff8eb', '#8aa8a6', 1.65));
    const birch = timber('#b36b3d'), spruce = material('#153b40'), mat = new T.MeshBasicMaterial({ map: print(1024, 600, g => {
        const field = g.createRadialGradient(550, 265, 50, 550, 270, 570);
        field.addColorStop(0, '#198886'); field.addColorStop(1, '#063339');
        g.fillStyle = field; g.fillRect(0, 0, 1024, 600);
        // Long pools of light between the timber ribs.
        const light = g.createLinearGradient(0, 0, 0, 485);
        light.addColorStop(0, '#ffb26650'); light.addColorStop(1, '#ff942000');
        g.fillStyle = light; g.transform(1, 0, -.38, 1, 0, 0);
        for (let x = 0; x < 1280; x += 132) g.fillRect(x, 0, 111, 485);
    }) });
    const window = new T.MeshBasicMaterial({ map: dusk(), side: T.DoubleSide });
    const tape = lit('#fff3db'), gold = lit('#ffbf56');
    p.box(root, spruce, 0, 0, -.14, 70, 70, .2);
    for (let i = -26; i <= 26; i++) p.box(root, birch, 0, i * .38, -.033, 28, .375, .05);
    for (const end of [-1, 1]) {
        const wall = p.place(root, new T.Group(), end * 13.9, 0, 0);
        wall.rotation.y = -end * Math.PI / 2;
        for (const side of [wall, ...(end === 1 ? [p.place(root, new T.Group(), 0, -6.25, 0)] : [])]) {
            p.mesh(side, new T.PlaneGeometry(28, 4.2), window, 0, 0, 3.18);
            p.box(side, spruce, 0, 0, .6, 28, .2, 1.2);
            for (let i = -14; i <= 14; i += 2) {
                p.box(side, birch, i, .12, 2.65, .15, .26, 5.3);
                p.box(side, gold, i - .07, .27, 2.25, .024, .022, 2);
            }
            for (const h of [1.18, 5.2]) p.box(side, birch, 0, .1, h, 28, .26, .12);
            for (const x of [-5, 5]) {
                p.box(side, birch, x, .84, .43, 4.1, .52, .11, .04);
                for (const dx of [-1.7, 1.7]) p.box(side, p.ink, x + dx, .84, .2, .15, .46, .4);
            }
        }
    }
    // Continuous rubber surface, singles markings and contrasting service boxes.
    p.box(root, mat, 0, 0, .005, 15.7, 9.2, .03, .014);
    for (const z of [-B.WIDE, B.WIDE]) p.box(root, tape, 0, z, .023, B.LONG * 2, .055, .004);
    for (const d of [-1, 1]) {
        for (const x of [B.LONG, B.SHORT]) p.box(root, tape, x * d, 0, .024, .052, B.WIDE * 2, .005);
        p.box(root, tape, d * (B.LONG + B.SHORT) / 2, 0, .024, B.LONG - B.SHORT, .05, .005);
        p.box(root, gold, d * 3.52, 0, .03, .19, .08, .01);
        p.drum(root, p.ink, 0, d * 2.72, .81, .047, 1.62);
        p.drum(root, p.brass, 0, d * 2.72, .09, .2, .16, .15);
        p.drum(root, gold, 0, d * 2.72, 1.55, .058, .12);
    }
    p.label(root, 'K L Ö X H U L T', 0, 3.56, .04, 4, .58, '#ffc969');
    const net = print(1024, 160, g => {
        g.fillStyle = '#0b192c';
        for (let i = 0; i < 1024; i += 13) { g.fillRect(i, 0, 2, 160); g.fillRect(0, i, 1024, 2); }
    });
    p.mesh(root, new T.PlaneGeometry(5.42, .78), new T.MeshBasicMaterial({ map: net, transparent: true, depthWrite: false, side: T.DoubleSide }), 0, 0, 1.15).rotation.y = Math.PI / 2;
    p.box(root, tape, 0, 0, B.TAPE, .04, 5.45, .05);
    p.batch();
    return p;
}
