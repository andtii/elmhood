import * as T from 'three';
import { Parts, lit, material } from '../../games/table/parts.ts';
import { print } from '../../games/table/print.ts';
import { rng } from '../games/kit.ts';
import { TOP, BOT, MID, L, R, MR, GOAL, PR } from '../games/luftpuck.ts';

export const colours = ['#00edcf', '#ff512f'] as const;
const inks = ['#007f87', '#cb3032'] as const;
const width = R - L, length = BOT - TOP;

function ice() {
    return print(width * 6, length * 6, g => {
        g.scale(6, 6); g.translate(-L, -TOP);
        const glaze = g.createLinearGradient(0, TOP, 0, BOT);
        for (const [i, c] of ['#ffccbd', '#ffefe2', '#deeff7', '#c4f6fb', '#8cdbed'].entries()) glaze.addColorStop(i / 4, c);
        g.fillStyle = glaze; g.fillRect(L, TOP, width, length);
        const circle = (x: number, y: number, r: number) => {
            g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
        };
        g.globalAlpha = .68;
        for (const i of [0, 1] as const) {
            g.save();
            g.translate(120, i ? TOP : BOT); g.scale(1, i ? 1 : -1);
            g.fillStyle = g.strokeStyle = inks[i];
            g.fillRect(-112, 90, 224, 2);
            g.lineWidth = 1.4;
            circle(0, 0, GOAL);
            g.globalAlpha = .16; g.fill(); g.globalAlpha = .68;
            for (const x of [-65, 65]) {
                g.lineWidth = .85; circle(x, 54, 18);
                circle(x, 54, 2.4); g.fill();
                for (const d of [-1, 1]) {
                    g.fillRect(x + d * 6, 50, 1, 8);
                    g.fillRect(x + d * 20, 51, -4 * d, 1);
                    g.fillRect(x + d * 20, 57, -4 * d, 1);
                }
            }
            for (let x = -106; x < 111; x += 6) g.fillRect(x, 6, 1, 3);
            g.restore();
        }
        g.fillStyle = g.strokeStyle = '#205377'; g.lineWidth = 1;
        g.fillRect(L, MID - .8, width, 1.6);
        circle(120, MID, 35);
        g.save(); g.translate(120, MID);
        g.fillStyle = '#164263'; circle(0, 0, 31); g.fill();
        // Sunset, pines and their reflection in Möckeln.
        g.fillStyle = '#ff915e'; circle(0, -6, 15); g.fill();
        g.fillStyle = '#faffeb';
        for (const x of [-20, -11, 12, 19]) {
            const h = Math.abs(x) > 15 ? 16 : 23;
            g.fill(new Path2D(`M${x} ${3-h}l-6 ${h}h12Z`));
        }
        for (let i = 0; i < 5; i++) {
            g.fillStyle = i % 2 ? '#fbb876' : '#71e4df';
            g.fillRect(-24 + i * 4, 5 + i * 4, 48 - i * 8, 2);
        }
        g.restore();
        g.font = 'italic 900 9px Arial'; g.textAlign = 'center';
        g.fillStyle = '#174d6d';
        g.fillText('M Ö C K E L N', 120, MID - 39);
        g.fillText('W I N T E R   C U P', 120, MID + 46);
        const rand = rng(841);
        g.lineWidth = .22; g.strokeStyle = '#ffffff88';
        for (let i = 0; i < 2600; i++) {
            const x = rand() * R, y = rand() * BOT;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand() * 45 - 22, y + rand() * 45 - 22); g.stroke();
        }
        g.fillStyle = '#28568056';
        for (let x = L + 2; x < R; x += 4) for (let y = TOP + 2; y < BOT; y += 4) g.fillRect(x, y, .52, .52);
    });
}

export function rink(p: Parts) {
    const f = p.fixed;
    p.box(f, p.dark, 120, MID, -13, width + 29, length + 28, 23, 6);
    p.box(f, p.chrome, 120, MID, -3, width + 27, length + 26, 4, 2);
    const sheet = new T.MeshStandardMaterial({ map: ice(), roughness: .36 });
    p.mesh(f, new T.PlaneGeometry(width, length), sheet, 120, MID, 0).rotation.x = -Math.PI / 2;
    const lamps = colours.map(lit);
    for (const i of [0, 1] as const) {
        const end = i ? TOP : BOT, dir = i ? -1 : 1, lamp = lamps[i]!;
        const team = material(inks[i], .33);
        p.box(f, p.ink, 120, end + dir * 6, -1, GOAL * 2, 12, 2);
        for (let x = -36; x <= 36; x += 4) p.box(f, lamp, 120 + x, end + dir * 9, .1, 2.4, 3, 1);
        for (const side of [-1, 1]) {
            const x = 120 + side * (width / 2 + 6), y = MID + dir * length / 4;
            p.box(f, team, x, y, 2, 12, length / 2, 10, 1.4);
            p.box(f, p.ivory, x - side * 4, y, 7, 3, length / 2 - 2, 1.5, .5);
            for (let k = -5; k <= 5; k++) p.box(f, lamp, x + side, y + k * 12, 7, 3, 9, 1).rotation.y = .3 * side * dir;
            const span = width / 2 + 12 - GOAL, centre = 120 + side * (GOAL + span / 2);
            p.box(f, team, centre, end + dir * 6, 2, span, 12, 10, 1.6);
            p.box(f, lamp, centre, end + dir * 5, 7, span - 10, 2, 1);
            p.drum(f, p.chrome, 120 + side * (GOAL + 1), end, 4, 2, 10);
            p.drum(f, lamp, 120 + side * (GOAL + 1), end, 10, 2, 3);
            p.flare(f, colours[i], 120 + side * GOAL, end, 11, 24);
        }
    }
    const mallets = colours.map((c, i) => {
        const m = new T.Group(); p.scene.add(m);
        const enamel = material(c, .23, .21);
        p.drum(m, p.ink, 0, 0, 1, MR, 2);
        p.drum(m, enamel, 0, 0, 3, MR, 3, MR - 1);
        p.ring(m, lamps[i]!, 0, 0, 4, MR - 1, .9);
        p.ring(m, p.chrome, 0, 0, 5, 10.4, .75);
        p.drum(m, enamel, 0, 0, 8, 9, 8, 5.5);
        p.drum(m, p.dark, 0, 0, 12, 6, 2, 7);
        p.drum(m, enamel, 0, 0, 14, 7, 3, 6);
        p.ring(m, p.white, 0, 0, 15.4, 4.2, .5);
        const boost = p.flare(m, c, 0, 0, 14, 62);
        return { m, boost };
    });
    const puck = new T.Group(); p.scene.add(puck);
    p.drum(puck, p.ink, 0, 0, 2.4, PR, 4.8);
    p.ring(puck, p.amber, 0, 0, 4.6, PR - 1.7, .85);
    p.drum(puck, p.amber, 0, 0, 4.9, 2, .4);
    return { puck, mallets };
}
