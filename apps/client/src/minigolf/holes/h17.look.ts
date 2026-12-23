import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { WALL_H, WALL_W } from '../sim.ts';

type V = [number, number, number];
const { sin, cos, PI, max, min, hypot } = Math;
const cream = '#fff6db', toast = '#d77b29', dark = '#63250f', gold = '#ffb840', red = '#d52e32', blue = '#28626c';
function soft(m: Model, c: string, p: V, size: V, tilt?: V) {
    m.add(new T.SphereGeometry(1, 10, 7), c, p, size, tilt);
}

// The rolls of baked dough wrap the outside of each wall, right up to the icing.
function crust(k: Kit) {
    // A solid core below the inner turn fills the gap between the two coils.
    k.still.add(new T.CylinderGeometry(1.13, 1.17, 0.61, 36), '#a44912', k.at(0, 4.42, 0.211));
    return k.part(m => {
        // Adjacent decks share their end section, including the direction of the icing.
        const joins = new Map<string, V[]>();
        for (const deck of k.hole.decks!.slice(1)) {
            const { ring, id } = deck;
            const sign = Math.sign(ring.reduce((a, [x, y], i) => {
                const b = ring[(i + 1) % ring.length]!;
                return a + x * b[1] - y * b[0];
            }, 0));
            const rim = ring.map(([x, y], i) => {
                const key = x + ',' + y;
                const prev = joins.get(key);
                if (prev) return prev;
                const p = ring[(i + ring.length - 1) % ring.length]!, q = ring[(i + 1) % ring.length]!;
                const dx = (deck.open?.includes(i) ? x : q[0]) - (deck.open?.includes((i + ring.length - 1) % ring.length) ? x : p[0]);
                const dy = (deck.open?.includes(i) ? y : q[1]) - (deck.open?.includes((i + ring.length - 1) % ring.length) ? y : p[1]);
                const edge = (r: number, h: number) => k.at(x + sign * dy * r / hypot(dx, dy), y - sign * dx * r / hypot(dx, dy), h);
                const h = k.floor(x, y, id) + WALL_H;
                if (i % 2 === 1) {
                    m.block('#fffff2', edge(0.027, h + 0.022), [0.058, 0.038, 0.04], [0.3, i, 0.23]);
                    m.block(cream, edge(-0.013, h + 0.019), [0.029, 0.024, 0.035], [0, i + 0.5, 0.4]);
                }
                const profile = [edge(-WALL_W, h + 0.001), edge(0, h + 0.012), edge(0.047, h + 0.002),
                    edge(0.074, h - 0.018), edge(0.091, h - 0.066), edge(0.089, h - 0.105),
                    edge(0.064, h - 0.147), edge(0.052, max(-0.06, h - 0.18)), edge(0.084, h * 0.65 - 0.104),
                    edge(0.086, h * 0.38 - 0.082), edge(0.069, h * 0.18 - 0.076), edge(0.047, -0.095)];
                joins.set(key, profile);
                return profile;
            });
            // Shared vertices soften the shoulders. The toasted stripe follows the fold.
            const shades = [cream, '#fffdf8', cream, '#ffb536', '#e3761c', '#9d370d', dark, '#7b300f', '#df8031', '#ffb656', '#e58a33', toast].map(c => new T.Color(c));
            const positions: number[] = [], colours: number[] = [], triangles: number[] = [];
            const stride = shades.length;
            rim.forEach((section, i) => {
                section.forEach((p, j) => {
                    positions.push(...p);
                    const c = shades[j]!;
                    colours.push(c.r, c.g, c.b);
                    if (j === stride - 1 || deck.open?.includes(i)) return;
                    const a = i * stride + j, b = (i + 1) % rim.length * stride + j;
                    const [p0, q0] = sign > 0 ? [a, b] : [b, a];
                    triangles.push(p0, p0 + 1, q0, q0, p0 + 1, q0 + 1);
                });
            });
            const skin = new T.BufferGeometry();
            skin.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
            skin.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
            skin.setIndex(triangles);
            skin.computeVertexNormals();
            m.parts.push(skin);
        }
    });
}

function table(k: Kit) {
    const m = k.still;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 11; j++) {
        const c = i % 2 + j % 2;
        m.block([cream, '#f4927c', red][c]!, [-2.25 + 0.3 * i, -0.058, -0.15 - j * 0.3], [0.3, 0.084, 0.3]);
    }
    // The crinkled border of the parchment curls back against the steel.
    const paper = new T.Shape();
    paper.moveTo(-1.236, 0.63);
    for (let i = 0; i <= 36; i++) {
        const y = 0.63 + i * 0.04, x = -1.118 + 0.031 * sin(i * 0.69);
        paper.lineTo(x, y);
        if (i % 2 === 1) m.oval(i % 3 ? toast : dark, k.at(x + 0.109 + 0.101 * cos(i * 7), y, 0.005), [0.018 + 0.011 * cos(i), 0.009, 0.016]);
    }
    paper.lineTo(-1.233, 2.07);
    const edge = new T.ShapeGeometry(paper).rotateX(-PI / 2);
    m.add(edge, '#efb864', [0, 0.004, 0]);
    m.add(edge.clone().rotateY(-PI / 2), '#efb864', [-1.35, 0.001, -1.304]);
    for (let i = 0; i < 17; i++) {
        const x = 1.492 + i * 0.039, y = 2.868 + 0.021 * sin(10 * x);
        m.oval('#ffcd6e', k.at(x, y, k.floor(x, y) + 0.001), [0.031, 0.006, 0.019]);
    }
    for (let i = 0; i < 9; i++) {
        const x = 2.043 + 0.045 * cos(5 * i), y = 1.146 + i * 0.172;
        m.oval(toast, k.at(x, y, 0.003), [0.019, 0.009, 0.023]);
    }
    for (const [x, y] of [[-1.37, 0.31], [-1.23, 2.54]] as const) {
        soft(m, toast, k.at(x, y, 0.089), [0.23, 0.139, 0.23]);
        const swirl: T.Vector3[] = [];
        for (let j = 0; j <= 32; j++) {
            const r = 0.009 + 0.005 * j;
            swirl.push(new T.Vector3(x + r * sin(j * 0.42), 0.226 - r * r * 1.6, -y + r * cos(j * 0.42)));
            if (j % 5 === 0) m.block(cream, [x + r * sin(j * 0.42), 0.242 - r * r * 1.6, -y + r * cos(j * 0.42)], [0.033, 0.024, 0.025], [j, 0, 0.2]);
        }
        m.add(new T.TubeGeometry(new T.CatmullRomCurve3(swirl), 32, 0.015, 5), dark, [0, 0, 0]);
    }
}

// The timer, bowl and oven sit on the back of the board.
function bakery(k: Kit) {
    const m = k.still;
    m.block(blue, [0, 0.6, -7.900], [2.91, 1.41, 0.65]);
    for (let i = -5; i <= 5; i++) for (let j = 0; j < 5; j++) {
        m.block((i + j) % 2 ? '#f4e3bf' : '#f9f3dd', [i * 0.26, 0.129 + j * 0.26, -7.56], [0.253, 0.253, 0.05]);
    }
    m.block(blue, [0, 1.32, -7.900], [3.02, 0.1, 0.78]);
    m.block(dark, [0, 0.57, -7.51], [2.33, 1.05, 0.09]);
    k.glow.block('#f77b22', [0, 0.55, -7.457], [2.16, 0.8, 0.024]);
    for (const x of [-0.8, 0, 0.8]) {
        soft(m, toast, [x, 0.35, -7.425], [0.26, 0.19, 0.047]);
        m.block(dark, [x, 0.17, -7.41], [0.8, 0.05, 0.16]);
        m.stick(gold, [x, 1.01, -7.46], [x, 1.01, -7.360], 0.035);
    }
    m.stick(gold, [-0.91, 1.01, -7.360], [0.91, 1.01, -7.360], 0.046);
    for (const x of [-1, 1]) soft(m, red, [x, 1.2, -7.51], [0.09, 0.09, 0.08]);

    m.add(new T.CylinderGeometry(0.327, 0.346, 0.543, 18), blue, k.at(1.86, 5.97, 0.17));
    m.add(new T.CylinderGeometry(0.332, 0.334, 0.067, 18), gold, k.at(1.86, 5.97, 0.35));
    const timer = k.part(a => {
        soft(a, red, [0, 0.29, 0], [0.302, 0.36, 0.302]);
        a.add(new T.CylinderGeometry(0.305, 0.28, 0.14, 18), blue, [0, 0.068, 0]);
        for (let i = 0; i < 24; i++) a.block(cream, [0.302 * sin(i * PI / 12), 0.21, 0.302 * cos(i * PI / 12)], [0.016, i % 3 ? 0.044 : 0.098, 0.024], [0, i * PI / 12, 0]);
        soft(a, gold, [0, 0.633, 0], [0.11, 0.055, 0.054]);
        a.block(gold, [0, 0.099, 0.293], [0.04, 0.084, 0.03]);
    }, k.at(1.86, 5.97, 0.44));
    const bx = -1.93;
    m.add(new T.CylinderGeometry(0.21, 0.219, 0.1, 18), blue, [bx, -0.055, -3.48]);
    m.add(new T.CylinderGeometry(0.37, 0.21, 0.39, 18), blue, [bx, 0.19, -3.48]);
    m.add(new T.TorusGeometry(0.36, 0.025, 5, 20), cream, [bx, 0.39, -3.48], undefined, [PI / 2, 0, 0]);
    soft(m, gold, [bx, 0.399, -3.48], [0.35, 0.039, 0.35]);
    const whisk = k.part(a => {
        for (let i = 0; i < 3; i++) a.add(new T.TorusGeometry(1, 0.056, 4, 12), '#d0e3de', [0.07, 0.08, 0], [0.115, 0.24, 0.115], [0, i * PI / 3, -0.41]);
        a.stick(red, [0.17, 0.3, 0], [0.263, 0.51, 0], 0.041);
    }, k.at(bx, 3.48, 0.41));
    let target = 0, tick = 0;
    k.when('wall', () => { target += PI; });
    k.each(n => {
        whisk.rotation.y += min(target - whisk.rotation.y, n.dt * 10);
        const near = min(1, hypot(n.ball.x, n.ball.y - 4.42) / 4);
        if (n.since < 0 || near <= 0.02) tick = 0;
        else if ((tick -= n.dt) <= 0) {
            k.sound.tone(740, 0.037, 0.026, 'triangle', 0, 0.6);
            tick = 0.16 + near * 0.72;
        }
        timer.rotation.z = n.calm || n.since < 0 ? 0 : 0.055 * max(0, 1 - tick / 0.16) * sin(36 * n.t);
    });
}

function baker(k: Kit) {
    const skin = '#f8b37c', hair = '#dbc69f', pink = '#fa7561';
    // Each face of the quilting keeps the smooth normal of the rounded mitten.
    function checked(m: Model, p: V, size: V, tilt: V = [0, 0, 0]) {
        const g = new T.SphereGeometry(1, 16, 10).toNonIndexed();
        const uv = g.getAttribute('uv');
        m.add(g, '#1865a9', p, size, tilt);
        const colour = g.getAttribute('color'), white = new T.Color('#fffdf3');
        for (let i = 0; i < colour.count; i += 3) {
            const u = uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2);
            const v = uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2);
            if ((Math.floor(u * 8 / 3) + Math.floor(v * 5 / 3)) % 2) {
                for (let j = i; j < i + 3; j++) colour.setXYZ(j, white.r, white.g, white.b);
            }
        }
    }
    k.still.block('#9b461f', [-0.15, -0.04, -6.99], [0.92, 0.106, 0.64]);
    const cook = k.part(m => {
        for (const s of [-1, 1]) {
            soft(m, dark, [s * 0.193, 0.11, 0.08], [0.174, 0.123, 0.235]);
            soft(m, blue, [s * 0.185, 0.34, 0], [0.14, 0.28, 0.14]);
            soft(m, cream, [s * 0.423, 0.88, 0.092], [0.19, 0.313, 0.19], [0, 0, s * 0.36]);
        }
        soft(m, cream, [0, 0.77, 0], [0.472, 0.527, 0.353]);
        soft(m, blue, [0, 0.725, 0.1], [0.441, 0.469, 0.303]);
        for (let i = 0; i < 14; i++) m.oval(cream, [0.164 * sin(i * 7), 0.7 + 0.12 * cos(i * 13), 0.395 - 0.027 * sin(i * 7) ** 2], [0.014 + 0.012 * cos(i), 0.021, 0.009]);
        for (const s of [-1, 1]) {
            checked(m, [s * 0.127, 1.124, 0.277], [0.17, 0.08, 0.065], [0, 0, s * 0.38]);
            soft(m, skin, [s * 0.405, 1.43, 0], [0.109, 0.129, 0.081]);
        }
        soft(m, skin, [0, 1.477, 0], [0.441, 0.431, 0.399]);
        soft(m, hair, [0, 1.618, -0.096], [0.461, 0.38, 0.381]);
        for (let j = -3; j <= 3; j++) soft(m, hair, [j * 0.114, 1.786 - 0.016 * j * j, 0.25 - 0.019 * j * j], [0.132, 0.114, 0.13]);
        for (const s of [-1, 1]) {
            soft(m, pink, [s * 0.26, 1.387, 0.302], [0.099, 0.047, 0.032], [0, s * 0.53, 0]);
            soft(m, '#ae805e', [s * 0.172, 1.657, 0.355], [0.084, 0.019, 0.022], [0, 0, -s * 0.15]);
            m.add(new T.TorusGeometry(0.113, 0.013, 5, 20), blue, [s * 0.146, 1.511, 0.417], undefined, [0, s * 0.13, 0]);
            m.stick(blue, [s * 0.258, 1.51, 0.402], [s * 0.412, 1.493, 0.044], 0.012);
            for (let j = 0; j < 3; j++) soft(m, cream, [s * (0.223 + 0.03 * j), 1.376 + 0.016 * (j % 2), 0.351 - 0.017 * j], [0.015, 0.015, 0.013]);
        }
        m.stick(blue, [-0.037, 1.52, 0.434], [0.037, 1.52, 0.434], 0.013);
        soft(m, skin, [0, 1.422, 0.406], [0.062, 0.06, 0.076]);
        m.add(new T.TorusGeometry(0.083, 0.016, 6, 14, 2.4), dark, [0, 1.37, 0.37], undefined, [0, 0, -2.77]);
        soft(m, hair, [-0.281, 1.923, -0.105], [0.206, 0.205, 0.181]);
    }, k.at(-0.15, 6.99));
    const eyes = [-1, 1].map(s => k.part(m => {
        soft(m, dark, [0, 0, 0], [0.043, 0.067, 0.04]);
        soft(m, cream, [-0.009, 0.017, 0.038], [0.013, 0.015, 0.009]);
    }, [s * 0.164, 1.516, 0.369]));
    const mitts = [-1, 1].map(s => k.part(m => {
        checked(m, [0, 0, 0], [0.149, 0.199, 0.119]);
        soft(m, '#1865a9', [-s * 0.11, -0.023, 0.034], [0.087, 0.11, 0.084]);
        soft(m, cream, [0, -0.15, 0], [0.156, 0.057, 0.122]);
    }));
    const hat = k.part(m => {
        m.add(new T.CylinderGeometry(0.145, 0.167, 0.171, 14), cream, [0, 0, 0]);
        for (let i = -1; i <= 1; i++) soft(m, '#fffdf4', [0.118 * i, 0.104, 0], [0.118, 0.139 - 0.041 * i * i, 0.15]);
    });
    cook.add(...eyes, ...mitts, hat);
    const arms = mitts.map(() => k.part(m => soft(m, cream, [0, 0.5, 0], [0.117, 0.67, 0.117])));
    cook.add(...arms);
    const up = new T.Vector3(0, 1, 0), forearm = new T.Vector3();
    let high = 0, shame = 0;
    k.each(n => {
        const {z, air} = n.ball;
        if (n.since < 0) high = z;
        if (!air) high = max(high, z);
        const spring = max(n.on('boing:end'), n.on('short:end'));
        const jump = spring >= 0 && spring < 0.7 ? sin(PI * spring / 0.7): 0;
        const rolledBack = high - z > 0.083 || n.on('short:end') > 1.16;
        const hide = rolledBack && !air && n.since > 0 && z < 0.76;
        shame += (Number(hide) - shame) * min(1, n.dt * 5);
        const lift = sin(PI * shame);
        const sniff = min(1, z + 0.18) * (0.85 + 0.15 * sin(n.t * 4));
        cook.rotation.x = n.calm ? 0 : sniff * 0.195 - jump * 0.32;
        cook.position.y = n.calm ? 0 : jump * 0.32;
        cook.rotation.y = min(0.31, max(-0.31, n.ball.x * 0.23));
        hat.position.set(0.109 - shame * 0.239, 2.035 - 0.717 * shame + 0.264 * lift, 0.058 + 0.531 * shame + 0.28 * lift);
        hat.rotation.set(shame * 1.52, 0, -0.14);
        for (let i = 0; i < 2; i++) {
            const s = 2 * i - 1;
            eyes[i]!.scale.y = max(0.13, 1 - sniff * 1.3, air || (spring >= 0 && spring < 1.17) ? 1 : jump, i * shame);
            mitts[i]!.position.set(s * (0.486 - 0.232 * shame), 0.95 + 0.56 * jump + 0.398 * shame + 0.688 * lift, 0.31 + 0.21 * shame + 0.096 * lift);
            const arm = arms[i]!;
            arm.position.set(s * 0.49, 0.856, 0.126);
            forearm.copy(mitts[i]!.position).sub(arm.position);
            arm.scale.y = forearm.length();
            arm.quaternion.setFromUnitVectors(up, forearm.normalize());
            mitts[i]!.rotation.z = -s * jump * 0.57;
        }
    });
}

function mouse(k: Kit) {
    const fur = '#977970', pink = '#ff9c9b';
    const thief = k.part(m => {
        soft(m, fur, [0, 0.12, 0], [0.124, 0.151, 0.119]);
        for (const s of [-1, 1]) {
            soft(m, pink, [s * 0.075, 0.035, 0.069], [0.057, 0.034, 0.09]);
            soft(m, fur, [s * 0.126, 0.342, 0], [0.095, 0.11, 0.062]);
            soft(m, pink, [s * 0.126, 0.342, 0.032], [0.072, 0.086, 0.04]);
        }
        soft(m, fur, [0, 0.259, 0.059], [0.165, 0.129, 0.145]);
        for (const s of [-1, 1]) {
            soft(m, dark, [s * 0.073, 0.281, 0.19], [0.027, 0.037, 0.025]);
            soft(m, cream, [s * 0.073, 0.292, 0.212], [0.009, 0.01, 0.006]);
        }
        soft(m, pink, [0, 0.229, 0.217], [0.038, 0.031, 0.036]);
        m.add(new T.TorusGeometry(0.13, 0.012, 5, 16, PI * 1.41), pink, [-0.135, 0.058, -0.117], undefined, [1.26, 0, 0]);
    }, k.at(-1.59, 1.3));
    thief.rotation.y = 1.09;
    const paws = [-1, 1].map(() => k.part(m => soft(m, pink, [0, 0, 0], [0.054, 0.073, 0.056])));
    thief.add(...paws);
    const sugar = k.part(m => {
        m.add(new T.DodecahedronGeometry(1, 1), '#fffdf4', [0, 0, 0], [0.39, 0.239, 0.262]);
        for (let i = 0; i < 6; i++) m.oval(cream, [0.267 * cos(i), 0.17 * sin(i), 0.126], [0.102, 0.096, 0.097]);
    });
    k.each(n => {
        const t = max(n.on('boing:end'), n.on('short:end'));
        const clap = t >= 0 && t < 2.6 ? t : -1;
        const drop = clap < 0 ? 0 : min(1, clap * 3, (2.6 - clap) * 2);
        sugar.position.set(-1.62 - 0.372 * drop, 0.64 - 0.401 * drop * drop + 0.206 * sin(PI * drop), -1.34);
        sugar.rotation.z = 0.11 + drop * PI;
        paws.forEach((p, i) => p.position.set((2 * i - 1) * (0.174 - drop * (0.075 + 0.048 * cos((n.calm ? 5 : 15) * clap))), 0.4 - 0.233 * drop, 0.093 + 0.114 * drop));
    });
}

// Spring pad, with a hollow under the ball and a lip rising behind it.
function cushion(k: Kit) {
    const pad = k.part(m => {
        m.add(new T.LatheGeometry([[0.196, -0.005], [0.191, 0.041], [0.183, 0.079], [0.156, 0.102], [0.124, 0.09], [0.073, 0.053], [0, 0.048]].map(([r, h]) => new T.Vector2(r, h)), 24), '#ffbd50', [0, 0, 0]);
        for (let i = 0; i < 9; i++) soft(m, cream, [0.154 * cos(0.32 * i), 0.1, -0.154 * sin(0.32 * i)], [0.023, 0.007, 0.014]);
    }, k.at(-0.18, 2.2));
    const light = k.pool(-0.18, 2.2, 0.353, '#ffb326');
    for (let i = 0; i < 3; i++) {
        const x = 0.327 - 0.093 * i, y = 1.537 + 0.122 * i;
        for (const s of [-1, 1]) {
            const a = -0.655 + s * 0.91;
            k.still.block(red, k.at(x - 0.055 * sin(a), y - 0.055 * cos(a), 0.003), [0.035, 0.005, 0.122], [0, -a, 0]);
        }
    }
    for (const id of ['boing', 'short']) {
        k.when(id, () => k.sound.tone(261, 0.53, 0.13, 'sine', 0, 0.38));
        k.when(id+':end', () => {
            k.sound.tone(105, 0.38, 0.29, 'triangle', 0, 6);
            k.sound.tone(684, 0.42, 0.16, 'sine', 0.29, 0.46);
            k.sound.hiss(0.26, 0.1, 1780, 1);
            k.fx.puff(k.at(-0.18, 2.2, 0.12), {n: 10, size: 0.15, colours: ['#dbc9ae', '#c5b6a4'], speed: 1.04, spread: 0.91, life: 0.79});
            k.fx.ring(k.at(-0.18, 2.2, 0.018), cream, 0.48);
        });
    }
    k.each(n => {
        const age = max(n.on('boing'), n.on('short')), fly = max(n.on('boing:end'), n.on('short:end'));
        const d = hypot(n.ball.x + 0.18, n.ball.y - 2.2);
        const squash = age >= 0 && fly < 0 ? min(0.89, n.ball.z / 0.115) : min(1, max(0, (d - 0.224) * 5));
        pad.scale.y = fly >= 0 && fly < 0.7 ? 1 + 0.3 * sin(24 * fly) * Math.exp(-5 * fly) : max(0.015, squash);
        light.material.opacity = 0.38 + 0.14 * cos(n.t * 4);
    });
}

function pin(k: Kit) {
    const run = k.hole.movers![0]!;
    let last = -1;
    k.mover(0, (m, _, mv) => {
        m.add(new T.CylinderGeometry(mv.r, mv.r, mv.len * 2, 16), '#eaa755', [0, mv.r, 0], undefined, [0, 0, PI / 2]);
        for (const s of [-1, 1]) {
            m.stick(dark, [s * mv.len, mv.r, 0], [s * (mv.len + 0.067), mv.r, 0], 0.027);
            soft(m, red, [s * (mv.len + 0.052), mv.r, 0], [0.045, 0.038, 0.038]);
            m.add(new T.CylinderGeometry(mv.r + 0.002, mv.r + 0.002, 0.014, 16), dark, [s * 0.151, mv.r, 0], undefined, [0, 0, PI / 2]);
        }
        m.block(cream, [0, mv.r * 2, 0], [0.235, 0.003, 0.012]);
    }, (g, there, n) => {
        const phase = n.t % run.period;
        const p = run.p1!;
        const angle = phase * hypot(p[0] - run.p0[0], p[1] - run.p0[1]) / run.on! / run.r;
        g.visible = there > 0;
        g.children[0]!.rotation.x = angle;
        g.children[0]!.position.set(0, run.r * (1 - cos(angle)), -run.r * sin(angle));
        const beat = Math.floor((n.t + 0.58) / run.period);
        if (beat !== last && last >= 0) {
            k.sound.tone(169, 0.129, 0.18, 'triangle', 0, 0.49);
            k.sound.tone(145, 0.16, 0.19, 'triangle', 0.31, 0.53);
        }
        last = beat;
    });
    k.when('mover', () => k.sound.tone(84, 0.23, 0.26, 'triangle', 0, 0.48));
    let px = 0, py = 0;
    k.each(({ball: b, since}) => {
        if (since < 0 || b.air || hypot(px - b.x, py - b.y) < 0.14) return;
        px = b.x; py = b.y;
        k.fx.sparks(k.at(px, py, b.z + 0.009), {n: 2, colours: ['#fffda1', gold], size: 0.034, speed: 0.16, life: 0.29});
    });
}

// A single batch of sugar, each grain falling and bouncing on its own turn.
function finish(k: Kit, rolls: T.Group) {
    const grains: {x: number; y: number; h: number; delay: number}[] = [];
    const sugar = k.part(m => {
        const path = k.hole.line;
        for (let i = 0; i < 52; i++) {
            const j = i < 12 ? 0 : (i - 12) % (path.length - 2) + 1;
            const x = j ? path[j]![0] + 0.193 * sin(i * 7) : 0.39 + 1.38 * sin(i * 5);
            const y = j ? path[j]![1] + 0.137 * cos(i * 3) : 1.33 + 0.76 * cos(i * 7);
            const deck = k.hole.decks![j === 0 ? 0 : j <= 11 ? 1 : j <= 20 ? 2 : 3]!;
            const h = k.floor(x, y, deck.id) + 0.029;
            grains.push({x, y, h, delay: 1.04 + (i * 17 % 53) / 48});
            m.block('#fffdf3', k.at(x, y, h), [0.074, 0.057, 0.056], [i * 0.47, i, 0.23]);
        }
    });
    const mesh = sugar.children[0] as T.Mesh;
    const pos = mesh.geometry.getAttribute('position'), base = pos.array.slice();
    const perGrain = pos.count / grains.length;
    mesh.frustumCulled = false;
    let cup = Infinity, steam = false;
    k.when('cup', e => {
        cup = e.t; steam = false;
        for (let i = 0; i < 4; i++) k.sound.tone(1360 + i % 2 * 349, 0.23, 0.089, 'sine', 0.087 * i);
    });
    k.each(n => {
        if (n.since < 0) cup = Infinity;
        const t = n.since - cup;
        const breath = t >= 0 && t < 2.1 ? sin(PI * t / 2.1) ** 2 : 0;
        rolls.scale.y = 1 + breath * (n.calm ? 0.044 : 0.111);
        if (t >= 0.97 && !steam) {
            steam = true;
            k.sound.hiss(1.05, 0.136, 970, 0.7, 0, 0.53);
            for (let i = 0; i < 8; i++) {
                const a = i * PI / 4;
                k.fx.puff(k.at(0.703 * cos(a), 4.42 + 0.703 * sin(a), 1), {n: 3, size: 0.174, colours: ['#b8a597', '#c7b5a1'], life: 1.36, speed: 0.86, spread: 0.62});
                k.sound.tone(870 + i * 83, 0.058, 0.047, 'triangle', 0.72 + i * 0.13);
            }
        }
        sugar.visible = t >= 1 && t < 3.96;
        if (!sugar.visible) return;
        const size = min(1, (3.96 - t) * 3);
        grains.forEach(({x, y, h, delay}, i) => {
            const age = t - delay;
            const fall = age < 0 ? 3.1 : age < 0.76 ? 3.1 * (1 - (age / 0.76) ** 2) : age < 1.38 ? 0.26 * Math.abs(sin((age - 0.76) * PI / 0.31)) * (1.38 - age) / 0.62 : 0;
            for (let j = perGrain * i; j < perGrain * (i + 1); j++) {
                pos.setXYZ(j, x + (base[j * 3]! - x) * size, h + fall + (base[j * 3 + 1]! - h) * size, -y + (base[j * 3 + 2]! + y) * size);
            }
        });
        pos.needsUpdate = true;
    });
}

export default look({
    teeLift: [3.08, 1.28], smooth: true, stay: 4,
    colours: {felt: '#ffd588', wall: '#692708', top: cream, flag: red, sign: blue, accent: gold, sky: '#c3dec3'},
    decks: {tray: {felt: '#ffe4a8', sand: '#ffce83', wall: blue, top: '#adc6bf'}, rest: {sand: '#f4b859'}},
    rides: {boing: {as: 'none'}, short: {as: 'none'}},
    slow: ['boing:end', 'short:end'].map(on => ({on, for: 1.13, rate: 0.43})),
    cuts: [
        ...['boing', 'short'].flatMap(on => [
            {on, for: 0.89, eye: [0.39, 0.99, 0.83] as V, at: [-0.18, 2.2, 0.073] as V},
            {on, after: 0.89, for: 1.97, eye: [-0.8, -1.03, 2.65] as V, at: [0, 3.36, 0.91] as V},
        ]),
        {on: 'cup', for: 4, eye: [0, 0.08, 3.52], at: [0, 4.34, 0.91]},
    ],
    build(k) {
        table(k);
        const rolls = crust(k);
        bakery(k);
        baker(k);
        mouse(k);
        cushion(k);
        pin(k);
        finish(k, rolls);
    },
});
