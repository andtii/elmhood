// The fence of a pasture by a country road, as it is commonest there: a thick white rope and a thin wire on slender posts gone grey, some
// 6 m apart. (Rails, pickets, netting and iron, by the houses: the client's barrierGeo.ts.)
import { Color } from 'three';
import { frameBox } from '../hand.ts';
import { type Yard, bar, placeChance, spot } from '../yard.ts';
import type { V3 } from '../mesh-builder.ts';
import type { UV } from './lathe.ts';

const POST = ['#8b8271', '#7d7567', '#978d7b'].map((c) => new Color(c)), ROPE = new Color('#e4e1d6'), WIRE = new Color('#8f918e');

/** Along world points, `h` high, a post about every `every` metres. Leave its openings out. */
export function wireFence(b: Yard, pts: readonly UV[], { h = 1.2, every = 6 } = {}) {
    for (let k = 0; k + 1 < pts.length; k++) {
        const [ax, az] = pts[k]!, [bx, bz] = pts[k + 1]!, L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / every)), angle = Math.atan2(bz - az, bx - ax);
        const at = (i: number): [number, number, number] => { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; return [x, b.y(x, z), z]; };
        for (let i = 0; i < n + (k + 2 === pts.length ? 1 : 0); i++) {
            const [x, , z] = at(i), f = spot(b, x, z, angle), r = 0.04 + 0.015 * placeChance(x, z, 1), up = h + 0.12 * (placeChance(x, z, 2) - 0.3);
            frameBox(b.m, f, -r, r, -r, r, -0.2, up, POST[Math.floor(placeChance(x, z, 3) * POST.length)]!, { under: false });
        }
        for (let i = 0; i < n; i++) {
            const p = at(i), q = at(i + 1), over = (o: V3, y: number): V3 => [o[0], o[1] + y, o[2]], f = spot(b, (p[0] + q[0]) / 2, (p[2] + q[2]) / 2, angle), low = Math.min(p[1], q[1]) - f.base;
            bar(b.m, over(p, h * 0.9), over(q, h * 0.9), 0.022, ROPE); bar(b.m, over(p, h * 0.52), over(q, h * 0.52), 0.012, WIRE);
            frameBox(b.solid, f, -L / n / 2, L / n / 2, -0.06, 0.06, low - 0.4, Math.max(p[1], q[1]) - f.base + h * 0.95, ROPE);
        }
    }
}
