import * as T from 'three';
import { LANES, type Flipper } from '../games/flipper.ts';
import { playfield } from './print.ts';
import { Parts, lit } from './parts.ts';

export function cabinet(p: Parts, f: Flipper) {
    const { fixed, chrome, dark, brass, white, neon, amber, ink } = p;
    const field = new T.MeshStandardMaterial({ map: playfield(f.table), roughness: .36, metalness: .13 });
    p.box(fixed, dark, 120, 162, -14, 258, 351, 27, 4);
    p.box(fixed, field, 120, 160, -1, 240, 320, 2);
    for (const x of [-3, 243]) {
        p.box(fixed, chrome, x, 161, 6, 12, 348, 18, 2);
        p.box(fixed, ink, x, 161, 15, 8, 345, 1);
        p.box(fixed, neon, x, 161, 15.6, 1, 340, .3);
        for (let y = -2; y < 332; y += 40) {
            p.drum(fixed, chrome, x, y, 16, 2.4, 1.4, 2, 6);
            p.box(fixed, ink, x, y, 16.8, 2.6, .6, .2);
        }
    }
    p.box(fixed, chrome, 120, 333, 6, 257, 12, 18, 3);
    p.box(fixed, dark, 120, 332, 15, 234, 6, 1);
    p.box(fixed, brass, 120, 332, 15.5, 195, .7, .3);
    p.box(fixed, ink, 111, 316, .1, 64, 31, .3);
    for (const side of [1, -1]) {
        const x = side === 1 ? 41 : 181;
        p.box(fixed, dark, x, 310, 2.5, 66, 31, 5, 2);
        p.box(fixed, brass, x, 310, 5, 60, 23, .6);
        p.box(fixed, ink, x, 310, 5.4, 59, 22, .45);
        p.label(fixed, side === 1 ? 'LOKSTALLARNA' : 'ELMHOOD', x, 306, 5.8, 54, 7);
        p.label(fixed, side === 1 ? '★  750  ★' : '★  BONUS  ★', x, 314, 5.8, 45, 6, p.colour.trim);
        const sx = side === 1 ? 28 : 194;
        const triangle = new T.Shape();
        triangle.moveTo(0, 0); triangle.lineTo(6 * side, -31); triangle.lineTo(26 * side, -54); triangle.closePath();
        const plastic = p.mesh(fixed, new T.ExtrudeGeometry(triangle, { depth: 6, bevelThickness: 1, bevelSize: .7, bevelSegments: 2 }), p.enamel, sx, 190, 1);
        plastic.rotation.x = -Math.PI / 2;
        for (const [dx, y] of [[0, 190], [6, 221], [26, 244]] as const) {
            const px = sx + side * dx;
            p.drum(fixed, chrome, px, y, 5, 2.7, 10);
            p.drum(fixed, brass, px, y, 11, 2, 2, 2, 6);
            p.ring(fixed, neon, px, y, 9.5, 2.6, .55);
        }
        for (let i = 0; i < 3; i++) {
            const px = sx + side * (7 + i * 4);
            p.drum(fixed, i % 2 ? white : amber, px, 211 + i * 8, 8.3, 1 + .6 * i, .6);
            p.flare(fixed, p.colour.trim, px, 211 + i * 8, 9, 16);
        }
    }
    const bulbs: T.Sprite[] = [];
    for (const w of f.walls) {
        const [x, y] = w.a, dx = w.b[0] - x, dy = w.b[1] - y;
        // The moving plunger below represents this collision stop.
        if (y === 312 && dy === 0) continue;
        const len = Math.hypot(dx, dy), a = -Math.atan2(dy, dx);
        const outer = y <= 60 || x === 232 || x === 8;
        const h = outer ? 14 : 8;
        const bar = (mat: T.Material, z: number, width: number, height: number) => {
            p.box(fixed, mat, x + dx / 2, y + dy / 2, z, len + 1, width, height, .55).rotation.y = a;
        };
        if (w.kick) {
            bar(p.rubber, 5, 3, 5); bar(white, 7.6, 1, .3);
        } else {
            bar(dark, h / 2, 3.2, h); bar(chrome, h, 3.3, 1.4); bar(outer ? neon : amber, h + .8, 1.4, .4);
            if (outer) {
                for (let i = 6; i < len; i += 13) {
                    const u = x + dx * i / len, v = y + dy * i / len;
                    p.drum(fixed, white, u, v, h + 1, 1, .5);
                    bulbs.push(p.flare(fixed, p.colour.light, u, v, h + 2, 13));
                }
            }
        }
    }
    // A real pair of load-bearing wires and two high side guards. Use the horizontal
    // normal rather than a fixed X offset so the four rails stay parallel around the turn.
    for (const offset of [-7, -3, 3, 7]) {
        const outer = Math.abs(offset) === 7;
        const path = f.ramp.map((a, i, all) => {
            const prev = all[Math.max(0, i - 1)]!, next = all[Math.min(all.length - 1, i + 1)]!;
            const dx = next.x - prev.x, dy = next.y - prev.y, k = offset / Math.hypot(dx, dy);
            return new T.Vector3(a.x + dy * k, a.h + (outer ? 5 : 1), a.y - dx * k);
        });
        p.pipe(fixed, outer ? chrome : brass, path, outer ? .92 : .72, 112);
        if (outer) {
            p.pipe(fixed, neon, path.map(v => v.clone().add(new T.Vector3(0, .85, 0))), .33, 112);
            for (let i = 6; i < path.length; i += 21) {
                const v = path[i]!;
                p.drum(fixed, chrome, v.x, v.z, v.y - 2.8, 1, 6);
                p.drum(fixed, amber, v.x, v.z, v.y + 1, 1, .8);
            }
        }
    }
    if (f.table.route === 'express') {
        // Sleepers follow the curve across the top of the table.
        for (let i = 30; i < f.ramp.length - 30; i += 6) {
            const a = f.ramp[i]!, b = f.ramp[i + 1]!;
            p.box(fixed, dark, a.x, a.y, a.h, 17, 1.8, 1.1).rotation.y = Math.atan2(b.x - a.x, b.y - a.y);
        }
    }
    for (const u of [.31, .55, .78]) {
        const index = Math.floor(f.ramp.length * u);
        const a = f.ramp[index]!;
        p.drum(fixed, chrome, a.x, a.y, a.h / 2, 1.6, a.h);
    }
    const multipliers = Array.from({ length: 4 }, (_, i) => p.flare(fixed, p.colour.trim, 87 + i * 16, 249, 1, 25));
    const pressure = Array.from({ length: f.table.route === 'express' ? 3 : 0 }, (_, i) => {
        const x = 97 + i * 14;
        p.ring(fixed, brass, x, 210, .9, 4.7, .8);
        const bulb = lit('#57151c');
        p.drum(fixed, bulb, x, 210, .6, 4, 1);
        return bulb;
    });
    const gates = LANES.map(([x, y]) => {
        p.ring(fixed, brass, x, y, .5, 6, .7);
        const mat = lit('#365673');
        p.drum(fixed, mat, x, y, .3, 5.6, .6);
        p.label(fixed, '★', x, y, .8, 42, 9);
        return mat;
    });
    const launcher = p.place(p.scene, new T.Group(), 223, 312, 4);
    p.box(launcher, chrome, 0, 12, 0, 4, 24, 4, 1);
    p.box(launcher, p.rubber, 0, 0, 0, 12, 3, 8, 1);
    const coil = Array.from({ length: 141 }, (_, i) => new T.Vector3(4 * Math.sin(i * .45), 4 * Math.cos(i * .45), 2 + i * .12));
    p.pipe(launcher, chrome, coil, .6, 160);
    const gauge = Array.from({ length: 14 }, (_, i) => {
        const mat = lit('#072035');
        p.box(fixed, mat, 223, 284 - i * 9, .35, 9, 4, .6);
        return mat;
    });
    const arrows = Array.from({ length: f.table.route === 'dispatch' ? 2 : 5 }, (_, i) => {
        const mat = lit('#183957');
        const x = f.ramp[0]!.x;
        for (const s of [1, -1]) p.box(fixed, mat, x + s * 3, (f.table.route === 'dispatch' ? 173 : 190) + i * 7, .45, 7, 1.8, .6).rotation.y = -.45 * s;
        return mat;
    });
    return (game: Flipper, t: number) => {
        // Sweep the perimeter from both sides when a feature lights.
        const wave = (2 - game.newsT) * 1.4;
        bulbs.forEach((lamp, i) => {
            const offset = Math.abs(2 * i / bulbs.length - 1);
            const intensity = Math.max(0, 1 - Math.abs(wave - offset) * 5);
            lamp.scale.setScalar(13 + 36 * intensity);
            lamp.material.opacity = .6 + .4 * intensity;
        });
        pressure.forEach((lamp, i) => lamp.color.set(i < game.pressure ? '#ffba28' : '#57151c'));
        launcher.position.z = 312 + game.charge * 10;
        multipliers.forEach((lamp, i) => { lamp.material.opacity = game.mult >= i + 2 ? .9 : .04; });
        gates.forEach((m, i) => m.color.set(game.lanes[i] ? '#ff8b16' : '#365673'));
        arrows.forEach((m, i) => m.color.set(Math.floor(t * 9 + i) % 5 < 2 ? p.colour.light : '#205273'));
        gauge.forEach((m, i) => m.color.set(i < game.charge * gauge.length ? i > 10 ? '#ff324b' : p.colour.trim : '#0b2137'));
    };
}
