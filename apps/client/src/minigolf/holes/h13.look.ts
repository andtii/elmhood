import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { into, WALL_H } from '../sim.ts';
import type { P3 } from '../course.ts';

const cream = '#fff3ce', cocoa = '#542626', nose = '#ff7465', leaf = '#398636', sun = '#ffc732', orange = '#ff6817';
const pi = Math.PI, sides = [-1, 1];
const ease = T.MathUtils.smoothstep;
const pulse = (t: number, end: number) => ease(t, 0, 0.16) * (1 - ease(t, end - 0.23, end));

function carrot(m: Model, x: number, y: number, z: number) {
    m.add(new T.ConeGeometry(0.049, 0.176, 7), orange, [x, y, z], undefined, [0, 0, pi]);
    for (const s of sides) m.add(new T.OctahedronGeometry(), s > 0 ? leaf : '#74c930', [x + 0.024 * s, y + 0.125, z], [0.026, 0.079, 0.019], [0, 0, -s * 0.53]);
}

// Each row of the mesh follows the actual felt, including the lip of the cup.
function meadow(k: Kit) {
    const m = k.still, deck = k.hole.decks![0]!;
    // The yawner sits in a plug of earth behind the opening.
    k.post(0, soil => {
        soil.add(new T.CylinderGeometry(0.119, 0.143, 0.146, 12), '#92421e', [0, 0.021, 0]);
        for (let i = 0; i < 12; i++) {
            const a = i * pi / 6;
            if (i % 2) soil.add(new T.OctahedronGeometry(), '#9cc935', [0.129 * Math.sin(a), 0.134, 0.129 * Math.cos(a)], [0.018, 0.06, 0.021], [0, a, 0.43]);
            soil.oval(i % 3 ? leaf : '#91c937', [0.126 * Math.sin(a), 0.092, 0.126 * Math.cos(a)], [0.049, 0.043, 0.046]);
        }
    });
    const turf = '#62ab46';
    function grass(g: T.BufferGeometry, shape: (a: number, b: number) => [number, number, string, number]) {
        const pos = g.getAttribute('position'), colours: number[] = [];
        for (let i = 0; i < pos.count; i++) {
            const [x, y, colour, lift] = shape(pos.getX(i), pos.getY(i));
            pos.setXYZ(i, x, k.floor(x, y) + lift, -y);
            colours.push(...new T.Color(colour).toArray());
        }
        g.deleteAttribute('uv');
        g.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
        g.computeVertexNormals();
        m.parts.push(g);
    }
    const flowers = (x: number, y: number, h: number, tilt: number) => {
        for (let i = 0; i < 6; i++) {
            const a = i * pi / 3;
            m.add(new T.OctahedronGeometry(), cream, k.at(x + 0.031 * Math.cos(a), y + 0.031 * Math.sin(a), h + k.floor(x + 0.031 * Math.cos(a), y + 0.031 * Math.sin(a)) - k.floor(x, y)), [0.033, 0.005, 0.017], [0, a, tilt]);
        }
        m.add(new T.IcosahedronGeometry(), sun, k.at(x, y, h + 0.005), [0.022, 0.009, 0.024]);
    };
    for (const zone of deck.zones!) {
        if (zone.k !== 'hill' || zone.c[2] < 0.5) continue;
        const [cx, cy, r] = zone.c;
        grass(new T.RingGeometry(0.001, 1, 26, 12), (a, b) => {
            const d = Math.hypot(a, b), c = new T.Color('#b5db58').lerp(new T.Color('#3f923c'), d);
            if (Math.round(d * 13) % 4 === 1) c.multiplyScalar(1.13);
            return [cx + a * r * 0.93, cy + b * r * 0.93, '#' + c.getHexString(), 0.012 - 0.022 * ease(d, 0.79, 1)];
        });
        for (let i = 0; i < 7; i++) {
            const d = r * (0.28 + 0.085 * i), x = cx + d * Math.cos(i * 2.4), y = cy + d * Math.sin(i * 2.4);
            flowers(x, y, k.floor(x, y) + 0.009, 0.14);
        }
    }

    const [a, b, c, d] = k.hole.line.map(([x, y]) => new T.Vector2(x, y)) as [T.Vector2, T.Vector2, T.Vector2, T.Vector2];
    const path = new T.CurvePath<T.Vector2>();
    const bend = (p: T.Vector2, q: T.Vector2, v: T.Vector2) => {
        const before = q.clone().lerp(p, 0.13), after = q.clone().lerp(v, 0.13);
        path.add(new T.LineCurve(p, before));
        path.add(new T.QuadraticBezierCurve(before, q, after));
        return after;
    };
    const start = bend(a.clone().lerp(b, 0.08), b, c);
    path.add(new T.LineCurve(bend(start, c, d), d.clone().lerp(c, 0.21)));
    grass(new T.PlaneGeometry(2, 1, 10, 96), (u, t) => {
        const distance = t + 0.5;
        const p = path.getPoint(distance), dir = path.getTangent(distance);
        const round = (1 - Math.sqrt(1 - u * u)) * 0.18;
        p.addScaledVector(dir, round * (1 - ease(distance, 0, 0.05) - ease(distance, 0.95, 1)));
        const shade = Math.abs(u) > 0.95 ? turf : Math.round(u * 5) % 2 ? '#a9d854' : '#93cc4e';
        return [p.x + dir.y * u * 0.22, p.y - dir.x * u * 0.22, shade, 0.005];
    });

    const rim = k.row([...deck.ring, deck.ring[0]!], 0.131, 0);
    rim.forEach(([x, h, z], i) => {
        m.add(new T.IcosahedronGeometry(), i % 3 ? '#70bb3a' : '#87c73f', [x, h + WALL_H - 0.018, z], [0.105, 0.049, 0.109]);
        if (i % 10 === 0) flowers(x, -z, h + WALL_H + 0.033, 0);
        if (i % 4 === 1) for (const s of sides)
            m.add(new T.OctahedronGeometry(), leaf, [x + 0.02 * s, h + WALL_H + 0.032, z], [0.014, 0.062, 0.021], [0, 0, s * 0.5]);
    });
}

function burrow(k: Kit, x: number, y: number, r: number) {
    const m = k.still;
    const den = new T.RingGeometry(0.001, r, 24, 4), p = den.getAttribute('position');
    for (let i = 0; i < p.count; i++) p.setZ(i, k.floor(x + p.getX(i), y + p.getY(i)) + 0.007);
    den.computeVertexNormals();
    m.add(den, '#321c22', k.at(x, y), undefined, [-pi / 2, 0, 0]);
    for (let i = 0; i < 20; i++) {
        const a = i * pi / 10, u = Math.cos(a), v = Math.sin(a);
        const lump = (d: number, z: number) => k.at(x + d * u, y + d * v, k.floor(x + d * u, y + d * v) + z);
        m.add(new T.IcosahedronGeometry(), i % 3 ? '#b06235' : '#8b4528', lump(r, 0), [0.061, 0.019, 0.052]);
        if (i % 2) m.add(new T.OctahedronGeometry(), i % 3 ? '#64b02b' : '#9bcc37', lump(r + 0.018, 0.014), [0.061, 0.009, 0.039], [0, a, 0]);
        else m.add(new T.OctahedronGeometry(), '#90442a', lump(r + 0.076 + 0.016 * Math.sin(7 * i), 0.005), [0.017, 0.012, 0.017]);
    }
}

function garden(k: Kit) {
    const m = k.still;
    for (const fence of k.hole.decks![0]!.walls!) for (let i = 1; i < fence.length; i++) {
        const [x, y] = fence[i - 1]!, [a, b] = fence[i]!, l = Math.hypot(a - x, b - y);
        const at = (u: number, h: number) => k.at(x + (a - x) * u, y + (b - y) * u, h);
        const yaw = Math.atan2(b - y, a - x);
        m.block('#9f522e', at(0.5, 0.1), [l, 0.045, 0.084], [0, yaw, 0]);
        const count = Math.ceil(l / 0.146);
        for (let j = 0; j < count; j++) {
            const p = (j + 0.5) / count;
            m.block('#ffc66c', at(p, 0.105), [0.097, 0.22, 0.056], [0, yaw, 0]);
            m.add(new T.ConeGeometry(0.067, 0.059, 4), '#f8aa4f', at(p, 0.243), [1, 1, 0.63], [0, yaw + pi / 4, 0]);
        }
    }
    // Raised beds just outside the bank.
    const ring = k.hole.decks![0]!.ring;
    for (const [x, , z] of k.row(ring, 0.19, 0)) {
        if (-z < 6.38) continue;
        const yaw = Math.atan2(x, -z - 6.14);
        const dx = Math.sin(yaw), dz = -Math.cos(yaw);
        m.add(new T.IcosahedronGeometry(), '#804022', [x + 0.16 * dx, 0.012, z + 0.16 * dz], [0.19, 0.13, 0.19]);
        for (const d of [0.119, 0.241]) carrot(m, x + d * dx, 0.162, z + d * dz);
    }
}

// The ears show the next beat while the rest of the rabbit is still underground.
function ears(m: Model, fur: string, spread: number) {
    for (const s of sides) {
        const turn: P3 = [0, 0, -s * spread];
        const x = s * (0.075 + Math.sin(spread) * 0.13);
        m.oval(fur, [x, 0.26, 0], [0.062, 0.198, 0.053], turn);
        m.oval('#ff8c77', [x, 0.26, 0.033], [0.037, 0.151, 0.027], turn);
    }
}

function rabbit(k: Kit, i: number) {
    const ride = k.hole.rides![i]!, { id, mouth: [x, y], clock } = ride;
    const fur = ['#fff0c1', '#de8042', '#b6a1a1', '#fff6db', '#c5814b'][i]!;
    const size = [1.12, 0.97, 1, 1.53, 0.94][i]!;
    const giant = id === 'tip', header = id === 'head', thief = id === 'steal', kick = id === 'kick';
    const body = k.part(m => {
        m.add(new T.SphereGeometry(1, 6, 4), kick ? '#157779' : fur, [0, -0.224, 0], [0.153, 0.212, 0.136]);
        m.add(new T.SphereGeometry(1, 6, 4), cream, [0, -0.218, 0.053], [0.109, 0.179, 0.099]);
        if (kick) for (const s of sides) {
            m.add(new T.SphereGeometry(1, 6, 4), '#087f85', [0.072 * s, -0.202, 0.088], [0.068, 0.126, 0.068], [0, 0, s * 0.19]);
            m.add(new T.SphereGeometry(1, 6, 4), sun, [0.048 * s, -0.215, 0.148], [0.016, 0.016, 0.014]);
        }
        if (!thief) for (const s of sides) m.add(new T.SphereGeometry(1, 6, 4), fur, [s * 0.139, -0.172, 0.098], [0.057, 0.094, 0.057], [0, 0, s * 0.33]);
    });
    const face = k.part(m => {
        m.oval(fur, [0, 0, 0], [0.183, 0.158, 0.154], undefined, 1);
        for (const s of sides) {
            const a = 0.074 * s;
            m.oval(cream, [a * 0.59, -0.046, 0.131], [0.062, 0.047, 0.041]);
            m.oval(cocoa, [a, 0.015, 0.14], [0.025, kick ? 0.034 : 0.041, 0.018]);
            m.oval('#ffffff', [a + 0.005, 0.03, 0.155], [0.009, 0.01, 0.006]);
            if (thief) m.add(new T.TorusGeometry(0.055, 0.008, 4, 12), '#283452', [a, 0.01, 0.165]);
        }
        if (thief) m.block('#283452', [0, 0.017, 0.165], [0.044, 0.012, 0.011]);
        m.oval(nose, [0, -0.017, 0.17], [0.029, 0.021, 0.02]);
        if (!kick) m.block('#fffdf3', [0, -0.094, 0.142], [0.037, 0.037, 0.018]);
        if (header) {
            m.add(new T.CylinderGeometry(0.188, 0.194, 0.017, 18), sun, [0, 0.092, 0]);
            m.add(new T.CylinderGeometry(0.106, 0.129, 0.074, 16), '#ffd764', [0, 0.129, 0]);
            m.add(new T.CylinderGeometry(0.122, 0.13, 0.026, 16), '#ef4820', [0, 0.115, 0]);
        }
    });
    const pair = k.part(m => ears(m, fur, giant ? 0.57 : header ? 0.42 : 0.21));
    body.add(face); face.add(pair);
    const mouth = kick ? k.part(m => m.oval(cocoa, [0, 0, 0], [0.036, 0.038, 0.018]), [0, -0.084, 0.139]) : null;
    if (mouth) face.add(mouth);
    const feet = kick || thief ? k.part(m => {
        for (const s of sides) {
            const w = kick ? 0.062 : 0.047;
            m.add(new T.SphereGeometry(1, 6, 4), fur, [s * w, -0.061, -0.03], [w, 0.061, kick ? 0.128 : 0.075]);
            if (kick) m.add(new T.SphereGeometry(1, 6, 4), nose, [s * w, -0.057, 0.072], [0.04, 0.041, 0.037]);
        }
    }) : null;
    const legs = feet ? sides.map(() => k.part(m => m.add(new T.SphereGeometry(1, 6, 4), fur, [0, 0, 0], [kick ? 0.049 : 0.031, 0.52, kick ? 0.049 : 0.031]))) : [];
    const upAxis = new T.Vector3(0, 1, 0), reachTo = new T.Vector3();
    const [ex, ey, eh] = ride.ways[0]!.at(-1)!;
    k.each(n => {
        const t = n.on(id), end = n.on(id + ':end'), party = pulse(n.on('tip'), 1.62);
        const phase = clock ? into(clock, n.t) : 0;
        const up = clock && phase <= clock.on;
        const warn = clock && phase > clock.period - 1 ? ease(phase, clock.period - 1, clock.period - 0.78) : 0;
        const active = t >= 0 && end < 0;
        const ball = n.ball;
        const near = Math.hypot(ball.x - x, ball.y - y);
        const awake = (up || warn) && t < 0 && n.on('mole') < 0;
        const show = active || end >= 0 && end < 0.39 || awake || (party > 0 && !giant);
        body.visible = show;
        if (feet) feet.visible = show;
        for (const leg of legs) leg.visible = show;
        if (!show) return;
        const stay = end < 0 ? 1 : 1 - ease(end, 0.08, 0.39);
        const lift = active || end >= 0 ? stay : awake ? up ? 1 - ease(phase, clock!.on - 0.18, clock!.on) : (kick ? 0.53 : 0.42) * warn : 0;
        const duck = kick || active || end >= 0 ? 1 : ease(near, 0.09, 0.47);
        let bx = x + (kick ? -0.268 : thief ? -0.216 : 0), by = y + (kick ? 0.125 : thief ? 0.284 : 0.194);
        if (!active && (end < 0 || stay === 0)) { bx = x + (kick ? -0.262 : 0); by = y + (kick ? 0.16 : 0.117); }
        let h = -0.472 + (kick ? 0.874 : 0.78) * Math.max(lift * duck, party);
        const a = active ? ball.x : ex, b = active ? ball.y : ey, z = active ? ball.z : eh;
        if (kick && active) bx += 0.043 * ease(t, 0, 0.5);
        if ((header || giant) && (active || end >= 0 && stay > 0)) {
            bx = a; by = b;
            h = z - (header ? 0.168 : 0.156) * size - (giant ? 0.036 * (1 - ease(t, 0.53, 0.66)) : 0.024) - (1 - stay) * 0.91;
        }
        body.position.set(bx, h, -by);
        body.scale.setScalar(size);
        face.rotation.y = thief && active ? 0.72 * Math.sin(t * 7.7) : giant || header && active ? 0 : Math.atan2(ball.x - bx, Math.max(0.24, by - ball.y)) * 0.46;
        face.rotation.z = giant ? 0.22 * ease(t, 0.55, 0.78) : kick ? -0.25 * pulse(t, 0.65) : 0;
        if (kick) pair.scale.y = 1 + 0.17 * (active ? 1 - ease(t, 0, 0.18) : awake && up ? 1 : warn);
        pair.rotation.y = 0.31 * Math.sin(face.rotation.y * 3);
        pair.rotation.z = n.calm ? 0 : 0.077 * Math.sin(n.t * 6 + i);
        if (mouth) mouth.scale.y = active ? 1.26 : 0.24 + 0.7 * Math.max(0, Math.sin(phase * 5));
        if (feet) {
            const reach = active ? 1 : end >= 0 ? stay : 0;
            feet.position.set(T.MathUtils.lerp(bx, a, reach), T.MathUtils.lerp(h - 0.12, z - 0.024, reach), -T.MathUtils.lerp(by - 0.105, b, reach));
            legs.forEach((limb, j) => {
                const s = sides[j]!;
                limb.position.set(bx + 0.091 * s, h - 0.18, -by + 0.09);
                reachTo.copy(feet.position);
                reachTo.x += s * 0.052; reachTo.y -= 0.068; reachTo.z -= 0.045;
                reachTo.sub(limb.position);
                limb.position.addScaledVector(reachTo, 0.5);
                limb.scale.y = reachTo.length();
                limb.quaternion.setFromUnitVectors(upAxis, reachTo.normalize());
            });
        }
    });
}

function mole(k: Kit) {
    k.still.block(cocoa, k.at(-1.85, 2.12, 0.214), [0.038, 0.536, 0.038]);
    k.still.block(cocoa, k.at(-1.71, 2.12, 0.444), [0.37, 0.037, 0.038], [0, 0, 0.59]);
    k.sign(-1.57, 2.12, 0.53, 0.47, 0.226, 'Förlåt!', { bg: '#813816', fg: cream });
    const digger = k.part(m => {
        m.oval('#493542', [0, -0.11, 0], [0.162, 0.216, 0.135]);
        m.oval('#614655', [0, 0.02, 0], [0.18, 0.157, 0.164], undefined, 1);
        m.oval(nose, [0, 0.01, 0.162], [0.073, 0.045, 0.048]);
        for (const s of sides) {
            m.oval(cream, [0.081 * s, 0.051, 0.125], [0.039, 0.044, 0.033]);
            m.oval(cocoa, [0.081 * s, 0.05, 0.15], [0.02, 0.024, 0.016]);
        }
        m.oval('#ea935d', [-0.216, 0.017, 0.038], [0.124, 0.046, 0.058], [0, 0, -0.68]);
    });
    const hand = k.part(m => {
        m.oval('#ea935d', [0, -0.054, 0], [0.088, 0.047, 0.074]);
        m.oval('#503647', [-0.088, -0.104, -0.04], [0.134, 0.05, 0.055], [0, 0, 0.48]);
    });
    const arm = k.part(m => m.oval('#553646', [0, 0, 0], [0.51, 0.044, 0.045]));
    const axis = new T.Vector3(1, 0, 0), reach = new T.Vector3();
    const dirt = k.part(m => m.oval('#984923', [0, -0.034, 0], [0.102, 0.056, 0.087]));
    k.each(n => {
        const t = n.on('mole'), v = pulse(t - 0.88, 1.57), { x, y, z } = n.ball;
        digger.visible = v > 0;
        digger.position.set(-1.338 + ease(t, 1.33, 1.99) * 0.21, -0.23 + 0.53 * v, -2.137);
        hand.visible = t >= 0.89 && n.on('mole:end') < 0;
        hand.position.set(x, z, -y);
        arm.visible = hand.visible;
        arm.position.copy(digger.position);
        arm.position.y -= 0.096;
        reach.copy(hand.position).sub(arm.position);
        reach.y -= 0.076;
        arm.position.addScaledVector(reach, 0.5);
        arm.scale.x = reach.length();
        arm.quaternion.setFromUnitVectors(axis, reach.normalize());
        dirt.visible = t >= 0 && t < 1;
        dirt.position.set(x, z, -y);
    });
}

function harvest(k: Kit) {
    const bank = k.row(k.hole.decks![0]!.ring, 0.045, 0).filter(p => p[2] < -7);
    const crowd = k.part(m => {
        for (let i = 0; i < 7; i++) {
            const target = -1.7 + 0.483 * i;
            const [x, , edge] = bank.reduce((a, b) => Math.abs(b[0] - target) < Math.abs(a[0] - target) ? b : a);
            const z = edge - 0.034;
            const fur = [cream, '#cb6837', '#b69f92'][i % 3]!;
            m.oval(fur, [x, -0.153, z], [0.128, 0.19, 0.116]);
            m.oval(fur, [x, 0, z], [0.147, 0.162, 0.135], undefined, 1);
            for (const s of sides) {
                m.oval(fur, [x + 0.088 * s, 0.198, z], [0.05, 0.145, 0.047], [0, 0, -s * 0.29]);
                m.oval(nose, [x + 0.088 * s, 0.198, z + 0.026], [0.03, 0.112, 0.031], [0, 0, -s * 0.29]);
                m.oval(cream, [x + 0.039 * s, -0.046, z + 0.127], [0.043, 0.031, 0.026]);
                m.oval('#ffffff', [x + 0.065 * s, 0.04, z + 0.127], [0.009, 0.011, 0.007]);
                m.oval(cocoa, [x + 0.062 * s, 0.028, z + 0.113], [0.021, 0.033, 0.018]);
            }
            m.oval(nose, [x, -0.024, z + 0.132], [0.034, 0.024, 0.021]);
        }
    });
    const carrots = k.part(m => {
        for (let i = 0; i < 6; i++) carrot(m, -1.46 + i * 0.48, 0, -0.08 * Math.cos(3 * i));
    });
    const eater = k.part(m => {
        m.oval('#b05b32', [0, -0.15, 0], [0.154, 0.194, 0.141]);
        m.oval('#df8735', [0, 0, 0], [0.167, 0.137, 0.151], undefined, 1);
        ears(m, '#bf652c', 0.45);
        for (const s of sides) {
            m.oval(cocoa, [s * 0.073, 0.028, 0.134], [0.023, 0.031, 0.016]);
            m.oval(cream, [s * 0.048, -0.045, 0.125], [0.06, 0.041, 0.044]);
            m.oval('#df8735', [s * 0.058, -0.144, 0.176], [0.047, 0.074, 0.048]);
        }
        m.oval(nose, [0, -0.018, 0.162], [0.03, 0.022, 0.019]);
        carrot(m, 0, -0.151, 0.195);
    }, k.at(-2.138, 5.71, 0.303));
    k.still.oval('#90401c', k.at(-2.138, 5.71, 0.02), [0.234, 0.153, 0.249]);
    k.still.oval('#71371b', k.at(-2.083, 5.735, -0.07), [0.254, 0.109, 0.28]);
    const daisies = k.part(m => {
        for (const s of sides) {
            const x = s * 0.66;
            m.block(leaf, [x, 0.138, 0], [0.014, 0.276, 0.014]);
            for (let i = 0; i < 7; i++) {
                const a = i * 2 * pi / 7;
                m.oval(cream, [x + 0.058 * Math.cos(a), 0.276 + 0.058 * Math.sin(a), 0], [0.052, 0.024, 0.016], [0, 0, a]);
            }
            m.oval(sun, [x, 0.276, 0.016], [0.042, 0.042, 0.024]);
        }
    }, k.at(0.975, 5.756, 0.036));
    let startled = -10;
    k.when('wall', e => {
        if (Math.abs(e.y - 5.63) < 0.21 && (e.x < 0.46 || e.x > 1.49)) startled = e.t;
    });
    k.each(n => {
        if (n.since < 0) startled = -10;
        const t = n.on('tip'), surprise = pulse(n.since - startled, 1.23);
        eater.rotation.y = 0.66;
        eater.rotation.x = 0.26 + (n.calm ? 0 : 0.056 * Math.sin(n.t * 19)) - surprise * 0.81;
        eater.position.y = 0.304 + surprise * 0.083;
        const gap = Math.hypot(n.ball.x - 0.975, n.ball.y - 5.76);
        daisies.rotation.x = n.calm ? 0 : -0.32 + (0.12 + 0.44 * (1 - ease(gap, 0, 1))) * Math.sin(n.t * 9);
        crowd.visible = t >= 0 && t < 1.94;
        crowd.position.y = -0.36 + pulse(t, 1.94) * (0.615 + (n.calm ? 0 : 0.048 * Math.sin(t * 15)));
        const f = (t - 0.13) / 1.02;
        carrots.visible = f > 0 && f < 1 && !n.calm;
        carrots.position.set(0, 0.11 + 3.28 * f * (1 - f), -7.39);
        carrots.rotation.x = f * 2 * pi;
    });
}

function relay(k: Kit) {
    for (const [i, ride] of k.hole.rides!.entries()) {
        const { id } = ride;
        k.when(id, e => {
            k.fx.crumbs(k.at(e.x, e.y, e.z), { n: 14, colours: [leaf, '#a85a28', sun], speed: 1.35, life: 0.39, size: 0.032 });
            k.sound.hiss(0.19, 0.08, 830, 1, 0, 2);
            if (id === 'mole') {
                for (let j = 0; j < 5; j++) k.sound.tone(140 + j * 21, 0.11, 0.09, 'triangle', j * 0.17, 0.45);
                k.sound.tone(460, 0.17, 0.09, 'triangle', 1.13, 1.4);
                k.sound.tone(325, 0.31, 0.1, 'triangle', 1.29, 0.56);
            } else {
                k.sound.tone(162 + i * 53, 0.24, 0.12, 'triangle', 0, 1.84);
                if (id === 'tip') for (const [j, hz] of [392, 494, 587, 784].entries())
                    k.sound.tone(hz, 0.37, 0.075, 'sine', 0.12 * j);
            }
        });
        if (id !== 'mole') k.when(id + ':end', e => {
            const at = k.at(e.x, e.y, e.z);
            k.sound.tone(256 + i * 89, 0.23, 0.12, 'triangle', 0, 2.45);
            k.fx.flash(at, '#ffd36e', 0.54, 0.22);
            k.fx.sparks(at, { colours: [sun, cream], n: 12, life: 0.31, speed: 0.88, size: 0.025 });
        });
    }
}
export default look({
    teeLift: [1.13, 0.42],
    colours: { felt: '#62ab46', wall: '#396633', top: '#76ba40', flag: '#ff5926', sign: '#3e5a36', accent: '#f79723', sky: '#b67f85' },
    rides: { kick: { as: 'none' }, head: { as: 'none' }, steal: { as: 'none' }, tip: { as: 'none' }, mole: { as: 'none' } },
    cuts: [
        { on: 'kick', for: 1.36, follow: true, eye: [0.23, -1.57, 1.07] },
        { on: 'head', for: 1.34, follow: true, eye: [-0.46, -1.34, 0.91] },
        { on: 'steal', for: 2, follow: true, eye: [0.32, -1.52, 1.01] },
        { on: 'tip', for: 2.8, eye: [-0.23, 4.43, 1.66], at: [-0.43, 6.49, 0.36] },
        { on: 'mole', for: 2.76, eye: [-1.28, 0.02, 1.77], at: [-1.266, 2.11, 0.2] },
    ],
    build(k) {
        meadow(k);
        for (let i = 0; i < 4; i++) rabbit(k, i);
        mole(k);
        garden(k);
        harvest(k);
        relay(k);
        for (const r of k.hole.rides!) if (r.id !== 'mole') burrow(k, r.mouth[0], r.mouth[1], r.id === 'kick' ? 0.177 : 0.144);
        burrow(k, -1.24, 2.01, 0.14);
    },
});
