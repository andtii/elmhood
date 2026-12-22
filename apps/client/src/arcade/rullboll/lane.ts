import * as T from 'three';
import { rng } from '../games/kit.ts';
import { cups } from '../games/rollCard.ts';
import { floor, lip, radius, slope } from '../games/rullboll.ts';
import { Parts, lit, material } from '../../games/table/parts.ts';
import { print } from '../../games/table/print.ts';

const tau = Math.PI * 2;
const red = '#b52031', mint = '#0e6871', cream = '#fff2bf';

function maple() {
    return print(1024, 1536, g => {
        const random = rng(329);
        for (let j = 0; j < 16; j++) {
            g.fillStyle = 'hsl(32 65% ' + (55 + random() * 15) + '%)';
            g.fillRect(j * 64, 0, 64, 1536);
            g.fillStyle = '#57230388';
            g.fillRect(j * 64, 0, 2, 1536);
            for (let i = 0; i < 80; i++) {
                const x = j * 64 + random() * 64, y = random() * 1900 - 400;
                g.strokeStyle = i % 2 ? '#64230625' : '#fff3bd40';
                g.beginPath(); g.moveTo(x, y);
                g.bezierCurveTo(x + 10, y + 100, x - 10, y + 270, x, y + 470);
                g.stroke();
            }
        }
        for (const x of [36, 972]) {
            g.fillStyle = red; g.fillRect(x, 0, 16, 1536);
            g.fillStyle = cream; g.fillRect(x + 6, 0, 4, 1536);
        }
        g.textAlign = 'center';
        g.fillStyle = '#80231d';
        g.font = 'bold 66px Georgia';
        for (let i = -3; i <= 3; i++) g.fillText('♦', 512 + 106 * i, 570 + Math.abs(i) * 55);
        g.font = 'bold 58px Georgia';
        g.fillText('★   Ä L M H U L T   ★', 512, 122);
        g.fillRect(0, 0, 1024, 24);
    });
}

export function lane(p: Parts) {
    const f = p.fixed, scarlet = material(red), enamel = material(mint), bulbs = lit(cream);
    const wood = material('#fff8e9', .03, .29);
    wood.map = maple();
    const ramp = new T.PlaneGeometry(140, lip + 30, 1, 100).rotateX(-Math.PI / 2);
    const pos = ramp.attributes.position!;
    for (let i = 0; i < pos.count; i++) pos.setY(i, floor((lip - 30) / 2 - pos.getZ(i)));
    ramp.computeVertexNormals();
    p.mesh(f, ramp, wood, 0, -(lip - 30) / 2, 0);

    p.box(f, scarlet, 0, 35, -7, 164, 12, 19, 2);
    p.box(f, p.brass, 0, 34, 3, 161, 3, 1);
    const deck = p.place(f, new T.Group(), 0, -lip, floor(lip));
    deck.rotation.x = Math.atan(slope);
    const stretch = Math.hypot(1, slope);
    const shape = new T.Shape();
    shape.moveTo(-70, 0); shape.lineTo(70, 0); shape.lineTo(70, 185 * stretch); shape.lineTo(-70, 185 * stretch);
    const inside = material('#321317');
    inside.side = T.DoubleSide;
    for (const c of cups) {
        const y = (c.s - lip) * stretch;
        const hole = new T.Path();
        hole.absarc(c.x, y, c.r, 0, tau, true);
        shape.holes.push(hole);
        p.mesh(deck, new T.CylinderGeometry(c.r, c.r, 19, 48, 1, true), inside, c.x, -y, -5);
        p.drum(deck, p.ink, c.x, -y, -14, c.r, 1);
        p.ring(deck, p.brass, c.x, -y, .7, c.r + 1, 1.6);
        p.ring(deck, scarlet, c.x, -y, 3, c.r, 2);
        p.ring(deck, bulbs, c.x, -y, 5, c.r, .85);
        p.label(deck, String(c.value), c.x, -y, 3, c.value === 100 ? 50 : 75, 20);
    }
    p.mesh(deck, new T.ShapeGeometry(shape, 32).rotateX(-Math.PI / 2), enamel, 0, 0, 0);
    p.box(deck, scarlet, 0, -190, 9, 155, 8, 24, 3);
    p.box(deck, p.brass, 0, -190, 21, 155, 8, 2, 1);
    for (let i = -9; i <= 9; i++) p.drum(deck, bulbs, i * 8, -189, 23, 1.6, 2);
    for (const side of [-1, 1]) {
        const x = side * 76;
        for (const [a, b] of [[-30, 165], [165, 185], [185, lip], [lip, 392]] as const) {
            const h = floor(b) - floor(a), d = Math.hypot(b - a, h);
            const rail = p.place(f, new T.Group(), x, -(a + b) / 2, (floor(a) + floor(b)) / 2);
            rail.rotation.x = Math.atan2(h, b - a);
            p.box(rail, scarlet, 0, 0, -6, 12, d + 2, 32, 1.6);
            p.box(rail, p.brass, 0, 0, 10, 12, d + 1, 2, .8);
            p.box(rail, enamel, 0, 0, 11, 8, d, 1);
        }
        for (let s = -18; s < 388; s += 14) {
            p.drum(f, p.brass, x, -s, floor(s) + 12, 3, 1.6);
            p.mesh(f, new T.SphereGeometry(2.1, 10, 7), bulbs, x, -s, floor(s) + 13);
            if (s % 42 === 24) p.flare(f, '#ff9625', x, -s, floor(s) + 15, 20);
        }
    }
    for (const x of [-47, 47]) {
        p.label(deck, '★', x, -117, .4, 97, 23, '#ffce67');
        p.label(deck, '10', x, -29, .4, 70, 19, '#fff3d4');
        for (const side of [-1, 1]) p.box(deck, p.brass, x + side * 15, -29, .32, 9, 1, .6);
    }
    const ball = p.place(p.scene, new T.Group(), 0, 0, radius);
    p.mesh(ball, new T.SphereGeometry(radius, 48, 32), material('#df1725', .28, .18), 0, 0, 0);
    for (const offset of [-1.25, 1.25]) p.ring(ball, p.ivory, 0, 0, offset, radius - .27, .38);
    const ring = p.ring(p.scene, lit('#ffce21'), 0, 0, 0, 1, .104);
    ring.rotation.x += deck.rotation.x;
    const glow = p.flare(p.scene, '#ffb21a', 0, 0, 0, 54, .52);
    const aim = p.place(p.scene, new T.Group(), 0, 0, 0);
    for (let i = 1; i < 17; i++) p.drum(aim, i % 2 ? p.white : p.ink, 0, -i * 10, .35, 1.35, .4);
    const marker = p.mesh(aim, new T.ConeGeometry(5, 12, 3), scarlet, 0, -170, 2);
    marker.rotation.x = -Math.PI / 2;
    return { ball, ring, glow, aim };
}

// The miniature fair below the lane. The wheel turns behind the strings of lamps.
export function fair(p: Parts) {
    const f = p.fixed, warm = lit('#ffc66c'), blue = lit('#43c8ca'), ruby = lit('#ff5445');
    const random = rng(414);
    for (let i = 0; i < 220; i++) {
        const x = (random() - .5) * 1550, y = 110 - random() * 510;
        p.mesh(f, new T.OctahedronGeometry(.6 + random() * 1.8), i % 4 ? p.white : warm, x, -640, y);
    }
    for (const side of [-1, 1]) {
        p.box(f, blue, -277 + side * 42, -425, -156, 6, 6, 232).rotation.z = side * .38;
    }
    const wheel = p.place(p.scene, new T.Group(), -277, -420, -52);
    for (const r of [111, 121, 24]) p.ring(wheel, warm, 0, 0, 0, r, 1.8).rotation.x = 0;
    for (let i = 0; i < 12; i++) {
        const a = i * tau / 12;
        p.box(wheel, blue, 60 * Math.cos(a), 0, 60 * Math.sin(a), 120, 2, 1).rotation.z = a;
        p.mesh(wheel, new T.SphereGeometry(7, 10, 8), i % 2 ? ruby : warm, 121 * Math.cos(a), 0, 121 * Math.sin(a));
    }
    for (const side of [-1, 1]) {
        for (let k = 0; k < 4; k++) {
            const x = side * (190 + k % 2 * 90), z = -430 + k * 160;
            for (let i = 0; i < 16; i++) {
                const geo = new T.ConeGeometry(108, 108, 3, 1, true, i * tau / 16, tau / 16);
                p.mesh(f, geo, i % 2 ? p.ivory : p.rubber, x, z, -162);
            }
            p.drum(f, p.brass, x, z, -96, 1, 29);
            p.box(f, ruby, x + 10, z, -87, 20, 1, 9);
        }
        for (let k = 0; k < 3; k++) {
            const string = Array.from({ length: 19 }, (_, i) =>
                new T.Vector3(side * (89 + 18 * i), 8 - 65 * Math.sin(i / 18 * Math.PI) - k * 22, -342 + 145 * k));
            p.pipe(f, p.ink, string, 1);
            string.forEach(({ x, y, z }, i) => {
                p.mesh(f, new T.SphereGeometry(3.2, 8, 6), [warm, ruby, blue][i % 3]!, x, z, y - 4);
                if (i % 3 === 0) p.flare(f, '#ff9d38', x, z, y - 4, 38);
            });
        }
    }
    return wheel;
}
