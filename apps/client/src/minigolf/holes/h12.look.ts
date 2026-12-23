import * as T from 'three';
import type { P3 } from '../course.ts';
import { look, type Kit } from '../look.ts';
import { WALL_H } from '../sim.ts';

const snow = '#faffff', shade = '#a4ceeb', ice = '#5daedd', navy = '#193260', orange = '#ff682f', gold = '#ffbd3e';
const tau = Math.PI * 2, clamp = (x: number) => Math.min(1, Math.max(0, x));

export default look({
    colours: { felt: '#67b9dd', wall: '#93bee0', top: snow, flag: '#f94531', sign: '#17335e', accent: gold, sky: '#405792' },
    teeLift: [1.55, 0.83],
    rides: { drift: { as: 'none' }, powder: { as: 'gutter', colour: snow, colour2: shade, legs: false } },
    cuts: [
        { on: 'drift', eye: [0.19, 0.84, 2.19], for: 0.88 },
        { on: 'drift', after: 0.88, eye: [-0.49, -1.58, 1.21], follow: true, for: 3.09 },
        { on: 'drift', after: 3.97, eye: [0.52, 4.88, 1.67], at: [0.69, 5.95, 0.38], for: 1.85 },
        { on: 'powder', eye: [1.12, 1.45, 2.56], at: [0.63, 2.79, 1.18], for: 2 },
    ],
    build(k) {
        hillside(k);
        fork(k);
        for (const [i, f] of [0.395, 0.586, 0.771].entries()) snowman(k, i, f);
        avalanche(k);
        winter(k);
    },
});

// Each strip crosses the snow from lip to foot. The lip follows the solid edge,
// while the slope below rounds out between neighbouring wall segments.
function hillside(k: Kit) {
    const { at, still: m } = k;
    const pos: number[] = [], rgb: number[] = [];
    const strips = (rows: P3[][], palette: string[]) => {
        const c = palette.map((s) => new T.Color(s));
        for (let i = 1; i < rows.length; i++) {
            const l = rows[i - 1]!, r = rows[i]!;
            for (let j = 1; j < l.length; j++) {
                const a = l[j - 1]!, b = l[j]!, d = r[j - 1]!, e = r[j]!;
                const front = (b[2] - a[2]) * (d[0] - a[0]) > (b[0] - a[0]) * (d[2] - a[2]);
                for (const v of front ? [a, b, d, b, e, d] : [a, d, b, b, d, e]) {
                    pos.push(...v);
                    const col = c[v === a || v === d ? j - 1 : j]!;
                    rgb.push(col.r, col.g, col.b);
                }
            }
        }
    };
    for (const deck of k.hole.decks!) {
        const ring = deck.ring, n = ring.length;
        const outward = ring.map(([x, y], i) => {
            const [bx, by] = ring[(i + 1) % n]!;
            return new T.Vector2(by - y, x - bx).normalize();
        });
        const corner = outward.map((v, i) => v.clone().add(outward[(i + n - 1) % n]!).normalize());
        for (let i = 0; i < n; i++) {
            if (deck.open?.includes(i)) continue;
            const [ax, ay] = ring[i]!, end = (i + 1) % n, [bx, by] = ring[end]!;
            const count = Math.max(3, Math.ceil(Math.hypot(ax - bx, ay - by) / 0.107));
            const apron: P3[][] = [];
            for (let j = 0; j <= count; j++) {
                const t = j / count, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
                const d = corner[i]!.clone().lerp(corner[end]!, t).normalize();
                const z = k.floor(x, y, deck.id) + WALL_H;
                const width = Math.min(0.73, z * 0.6, Math.max(0.08, 7.6 - y), Math.max(0.19, y + 0.08), 2.29 - Math.abs(x));
                const bump = 0.024 * Math.sin(6 * x + 3 * y);
                const slope = (w: number, h: number) => at(x + w * d.x, y + w * d.y, h);
                apron.push([slope(-0.053, z - 0.025), slope(-0.033, z + 0.023), slope(0.061, z + 0.038 + bump * 0.45),
                    slope(width * 0.39, z * 0.89 + bump), slope(width * 0.76, z * 0.26), slope(width, -0.086)]);
            }
            strips(apron, [snow, snow, '#e3f7ff', shade, '#75a9d8', '#c4e7fc']);
        }
    }

    // Twin grooves in the blue strip, banked up the outsides of the three turns.
    const bottom = new T.CatmullRomCurve3(k.hole.line.slice(0, -1).map(([x, y]) => new T.Vector3(x, 0, y)));
    const grooves: P3[][] = [];
    for (let i = 0; i <= 144; i++) {
        const t = i / 144, p = bottom.getPointAt(t), dir = bottom.getTangentAt(t);
        grooves.push([-0.39, -0.177, -0.142, -0.109, 0.109, 0.142, 0.177, 0.39].map((w) => {
            w *= clamp((t - 0.023) * 25) * clamp((1 - t) * 14);
            const x = p.x + w * dir.z, y = p.z - w * dir.x;
            return at(x, y, k.floor(x, y) + 0.009);
        }));
    }
    strips(grooves, ['#ebfaff', '#78cdf5', '#196bc8', '#95e3ff', '#95e3ff', '#176ec7', '#82cdf2', '#e4faff']);

    // The high line is a ridge of its own. It tapers to nothing on the ice at either end.
    const ridge: P3[][] = [];
    for (let i = 0; i <= 84; i++) {
        const f = i / 84, { at: [x, z, y], way } = k.along('drift', f);
        const dir = new T.Vector2(-way[2], -way[0]).normalize();
        const width = 0.05 + 0.245 * Math.min(clamp(f * 6), clamp((1 - f) * 7));
        const edge = (s: number, h: number) => at(x + dir.x * s * width, -y + dir.y * s * width, h);
        const foot = z - 0.08 - (z + 0.01) * Math.min(clamp((f - 0.1) * 7), clamp((0.82 - f) * 7));
        ridge.push([edge(-1.38, foot), edge(-1.14, z - 0.075), edge(-0.89, z + 0.017),
            edge(-0.61, z - 0.004), edge(0, z - 0.002), edge(0.61, z - 0.004),
            edge(0.89, z + 0.017), edge(1.14, z - 0.075), edge(1.46, foot)]);
    }
    strips(ridge, [shade, shade, snow, '#77bdee', '#357bbc', '#77bdee', snow, shade, '#6493c3']);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.computeVertexNormals();
    m.parts.push(g);

    for (let i = 0; i < 17; i++) {
        const x = -1.32 + i * 0.121;
        m.oval('#eff8ff', at(x, 6.8 + 0.035 * Math.sin(i * 2), k.floor(x, 6.79, 'bowl') - 0.005), [0.159, 0.012, 0.136], undefined, 1);
    }
    for (let i = 0; i < 10; i++) {
        const x = -1.16 + 0.162 * i, y = 7.29 - 0.36 * (x + 0.4) ** 2;
        m.oval(i % 2 ? shade : '#e5f7ff', at(x, y, 0.2), [0.235, 0.079 + 0.004 * Math.cos(i * 2), 0.18], undefined, 1);
    }
}

function fork(k: Kit) {
    const { still: m, at } = k;
    // Snow behind the gap, with the opening left clear for both lines.
    const heap = k.part((b) => {
        for (let i = 0; i < 7; i++) {
            const { at: [x, h, z] } = k.along('powder', 0.18 + i * 0.041);
            b.oval(i % 2 ? '#f5fbff' : '#dbedff', [x - 0.98, h - 1.52, z + 2.62], [0.19, 0.176, 0.228], undefined, 1);
        }
        for (let j = 0; j < 5; j++) b.oval(snow, [-0.17, 0.047 * Math.sin(j), 0.1 - j * 0.094], [0.129, 0.126, 0.132], undefined, 1);
    }, at(0.92, 2.62, 1.36));
    const dent = k.part((b) => b.oval('#4a779c', [0, 0, 0], [0.086, 0.091, 0.032]), at(0.74, 2.412, 1.354));
    k.each((n) => {
        const t = n.on('powder');
        dent.visible = t > 0.41 && t < 2;
        heap.scale.y = !n.calm && t > 0.39 && t < 0.94 ? 1 - 0.3 * Math.sin((t - 0.39) * Math.PI / 0.55) : 1;
    });
    k.when('powder', () => k.sound.tone(230, 0.34, 0.24, 'triangle', 0.35, 0.34));

    // An open arch of pressed snow at the crest, striped on its inside.
    const arch = k.part((b) => {
        for (const [r, w, c] of [[0.232, 0.08, snow], [0.159, 0.031, '#17639a']] as const)
            b.add(new T.TorusGeometry(r, w, 7, 22, Math.PI), c, [0, 0, 0]);
        for (const s of [-1, 1]) {
            b.oval(snow, [s * 0.241, -0.096, 0], [0.096, 0.181, 0.126], undefined, 1);
            b.stick(navy, [s * 0.202, 0.147, 0], [s * 0.202, 0.505, 0], 0.011);
            b.block(orange, [s * 0.279, 0.434, 0], [0.174, 0.105, 0.015], [0, 0.12 * s, -0.11 * s]);
            b.oval(gold, [s * 0.202, 0.52, 0], [0.027, 0.027, 0.027]);
        }
    }, at(1.09, 2.41, 1.42));
    arch.rotation.y = -0.67;
    const show = k.fade(arch);
    k.each((n) => show(n.ball.y > 2.28 && n.ball.y < 4.85 && n.ball.x > 0.56 ? 0.02 : 1));
    // Paint the lip in short bands that follow the cross-slope.
    for (let i = 0; i < 7; i++) {
        const g = new T.PlaneGeometry(0.055, 0.079, 3, 5);
        const p = g.getAttribute('position');
        for (let j = 0; j < p.count; j++) {
            const u = p.getX(j) + 0.057 * (i - 3), v = p.getY(j);
            const x = 0.848 + 0.84 * u + 0.54 * v, y = 1.94 - 0.54 * u + 0.84 * v;
            p.setXYZ(j, x, k.floor(x, y) + 0.016, -y);
        }
        g.computeVertexNormals();
        m.add(g, i % 2 ? snow : '#ff4121', [0, 0, 0]);
    }
}

function snowman(k: Kit, i: number, f: number) {
    const { at: [x, h, z] } = k.along('drift', f);
    const wool = ['#713dc5', '#008672', '#ff9236'][i]!, s = i === 1 ? -1 : 1;
    const body = k.part((m) => {
        m.oval('#e2f5ff', [0, 0.122, 0], [0.164, 0.168, 0.154], undefined, 1);
        for (const a of [-1, 1]) {
            m.stick('#673d30', [0.1 * a, 0.17, 0], [0.224 * a, 0.26, 0], 0.012);
            m.stick('#673d30', [0.18 * a, 0.226, 0], [0.19 * a, 0.275, 0], 0.009);
            m.oval(navy, [0, 0.133 + a * 0.04, 0.15], [0.018, 0.018, 0.013]);
        }
    }, [x, h, z]);
    const head = k.part((m) => {
        m.oval(snow, [0, 0, 0], [0.136, 0.133, 0.13], undefined, 1);
        for (const a of [-1, 1]) {
            m.oval(navy, [a * 0.051, 0.028, 0.121], [0.015, i === 2 ? 0.005 : 0.021, 0.009]);
            m.oval('#ff9281', [a * 0.078, -0.02, 0.105], [0.028, 0.016, 0.011]);
            m.block(navy, [a * 0.05, 0.061, 0.103], [0.045, 0.009, 0.012], [0, 0, a * (i === 1 ? -0.51 : 0.25)]);
        }
        m.oval(navy, [0, -0.057, 0.118], [i === 0 ? 0.015 : 0.033, i === 2 ? 0.005 : 0.022, 0.009]);
    });
    const nose = k.part((m) => m.add(new T.ConeGeometry(0.026, 0.124, 9), orange, [0, 0, 0.053], undefined, [1.57, 0, 0]));
    const scarf = k.part((m) => {
        m.add(new T.TorusGeometry(0.108, 0.032, 6, 14), wool, [0, 0, 0], undefined, [1.57, 0, 0]);
        m.block(wool, [0.079, -0.065, 0.133], [0.064, 0.162, 0.021], [0, 0, 0.29]);
        m.block(gold, [0.094, -0.114, 0.134], [0.066, 0.023, 0.024], [0, 0, 0.29]);
    });
    const hat = k.part((m) => {
        m.add(new T.CylinderGeometry(0.089, 0.125, 0.102, 14), wool, [0, 0.049, 0]);
        m.add(new T.CylinderGeometry(0.141, 0.145, 0.032, 16), navy, [0, 0, 0]);
        m.add(new T.CylinderGeometry(0.11, 0.12, 0.022, 14), gold, [0, 0.03, 0]);
        m.oval(wool, [0, 0.118, 0], [0.045, 0.045, 0.045]);
    });
    const finish = k.along('drift', 0.91).at;
    let hit = false, breath = 0, reversed = false;
    k.each((n) => {
        const t = n.on('drift'), u = t < 0 ? -1 : k.carried('drift', t);
        const d = (u - f + 0.065) * 4.7;
        if (d >= 0 && !hit) {
            k.fx.puff([x + s * 0.107, h + 0.21, z], { colours: [snow, shade], n: 15, size: 0.094, speed: 1.21, life: 0.49 });
            k.fx.crumbs([x, h + 0.17, z], { colours: [snow, ice], n: 20, size: 0.054, speed: 1.9 });
            k.sound.hiss(0.22, 0.33, 850, 1);
            k.sound.tone(236 - i * 44, 0.29, 0.33, 'triangle', 0, 0.44);
            k.fx.shake(0.14);
        }
        hit = d >= 0;
        const back = clamp((t - 4.47 - i * 0.089) * 1.9);
        const fly = clamp(d / 0.91), out = clamp(d * 7) * (1 - back);
        const arc = Math.sin(Math.PI * fly) * (n.calm ? 0.24 : 1);
        if (i === 1 && back === 1) reversed = true;
        if (n.ball.y < 1) reversed = false;
        const angle = -0.34 + (i === 1 ? (reversed ? 1 : back) * Math.PI : 0);
        body.rotation.y = -0.34;
        body.scale.setScalar(1 - out);
        head.position.set(x + s * 0.27 * out, h + 0.36 + arc * 0.29 - out * 0.27, z);
        head.rotation.set(arc * 3, angle, -s * arc * 1.6);
        head.scale.setScalar(1 - out * clamp((fly - 0.64) * 3));
        nose.position.set(head.position.x + Math.sin(angle) * 0.124 - s * out * 0.65, head.position.y + arc * 0.10, z + Math.cos(angle) * 0.124);
        nose.rotation.set(arc * 4, angle, 0);
        nose.scale.copy(head.scale);
        scarf.position.set(x - s * 0.285 * out, h + 0.245 + arc * 0.29, z - out * 0.23);
        scarf.rotation.set(arc * 2, arc * 4 - 0.34, arc);
        scarf.scale.copy(head.scale);
        const land = i === 2 ? clamp(d / 1.23) * (1 - back) : 0;
        hat.position.set(x + (finish[0] - x) * land - s * arc * 0.41,
            h + 0.454 + (i === 2 ? Math.sin(Math.PI * land) : arc) * 0.157 + (finish[1] + 0.03 - h - 0.454) * land, z + (finish[2] - z) * land);
        hat.rotation.set(0, fly * tau, s * (0.13 + arc * 1.3));
        hat.scale.setScalar(i === 2 ? 1 - Math.sin(Math.PI * back) : head.scale.x);
        if (!hit && !n.calm && n.t >= breath) {
            breath = n.t + 2.4 + i * 0.36;
            k.fx.puff([x - 0.06, h + 0.3, z + 0.15], { colours: [snow], n: 3, size: 0.046, speed: 0.21, life: 0.57, way: [-1, 0.5, 1] });
        }
    });
}

function avalanche(k: Kit) {
    const ball = k.part((m) => {
        m.oval(snow, [0, 0, 0], [1, 1, 1], undefined, 1);
        for (let j = 0; j < 19; j++) {
            const a = j * 2.4, y = j / 10 - 0.9, r = Math.sqrt(1 - y * y);
            m.oval(j % 3 ? snow : shade, [r * Math.sin(a), y, r * Math.cos(a)], [0.14, 0.14, 0.15]);
        }
    });
    k.fade(ball)(0.56);
    k.when('drift', () => {
        k.sound.tone(102, 3.64, 0.21, 'triangle', 0.47, 0.42);
        k.sound.hiss(3.43, 0.13, 184, 1.8);
    });
    let broken = false;
    k.each((n) => {
        const t = n.on('drift'), f = t < 0 ? 0 : k.carried('drift', t);
        const r = (0.046 + 0.134 * clamp((f - 0.12) * 2.4)) * clamp((0.916 - f) * 24);
        ball.visible = f > 0.12 && r > 0.04;
        ball.scale.setScalar(r);
        ball.position.set(n.ball.x, n.ball.z + r * 0.72, -n.ball.y);
        ball.rotation.x = n.calm ? 0 : -f * 39;
        if (f > 0.89 && !broken) {
            k.fx.puff(k.at(n.ball.x, n.ball.y, n.ball.z + 0.09), { n: 19, colours: [snow, ice], speed: 1.04, size: 0.088 });
            k.sound.tone(463, 0.26, 0.28, 'sine', 0, 2);
        }
        broken = f > 0.89;
    });
}

function winter(k: Kit) {
    const { at, still: m } = k;
    const wood = '#4d3440', brass = '#da8b31';
    // The starter's platform has two low timber cheeks, with a perch on the left.
    for (const [x, y, h] of [[-0.74, 0.62, 1.15], [0.69, 0.41, 1.15]] as const) {
        m.block(wood, at(x, y, h - 0.08), [0.11, 0.83, 0.12]);
        m.block(brass, at(x, y, h + 0.235), [0.126, 0.041, 0.133]);
        m.oval(snow, at(x, y, h + 0.33), [0.115, 0.044, 0.116]);
    }
    const bird = k.part((b) => {
        b.oval(navy, [0, 0.061, 0], [0.065, 0.078, 0.075], undefined, 1);
        b.oval('#ffab20', [0, 0.052, 0.031], [0.06, 0.064, 0.058], undefined, 1);
        b.oval(navy, [0, 0.126, 0.016], [0.058, 0.056, 0.057], undefined, 1);
        b.block(navy, [0, 0.056, -0.084], [0.047, 0.019, 0.135], [0.25, 0, 0]);
        for (const s of [-1, 1]) {
            b.oval(snow, [s * 0.034, 0.117, 0.048], [0.024, 0.022, 0.017]);
            b.oval(navy, [s * 0.033, 0.125, 0.061], [0.01, 0.01, 0.009]);
            b.oval('#377ca1', [s * 0.059, 0.065, -0.019], [0.018, 0.049, 0.067]);
        }
        b.add(new T.ConeGeometry(0.018, 0.052, 6), orange, [0, 0.116, 0.086], undefined, [1.57, 0, 0]);
    });
    k.each((n) => {
        const hop = n.calm ? 0 : Math.sin(Math.PI * clamp(n.since / 0.83));
        bird.position.set(-0.74 - 0.23 * hop, 1.51 + hop * 0.31, -0.62);
        bird.rotation.y = 1.02 - hop;
    });
    const lamps = [[1.36, 1.45, 1.85], [-1.83, 3.48, 1.55], [-0.58, 4.89, 0.96]] as const;
    for (const [x, y, h] of lamps) {
        const arm = -Math.sign(x) * 0.236;
        k.pool(x + arm * 2.15, y, 0.268, '#ffab3a', 'run').material.opacity = 0.44;
        m.stick(wood, at(x, y, -0.075), at(x, y, h + 0.05), 0.043);
        m.stick(wood, at(x, y, h), at(x + arm * 1.21, y, h), 0.035);
        m.stick(wood, at(x, y, h - 0.175), at(x + arm * 0.56, y, h), 0.019);
        m.oval(snow, at(x, y, h + 0.05), [0.069, 0.04, 0.068]);
        const lantern = k.part((_, b) => {
            b.stick(navy, [0, 0, 0], [0, -0.108, 0], 0.009);
            b.add(new T.CylinderGeometry(0.028, 0.109, 0.062, 7), brass, [0, -0.105, 0]);
            b.add(new T.CylinderGeometry(0.081, 0.065, 0.156, 7), '#ffdf74', [0, -0.206, 0]);
            b.add(new T.CylinderGeometry(0.081, 0.069, 0.038, 7), navy, [0, -0.29, 0]);
            for (const a of [-1, 1]) b.stick(brass, [a * 0.067, -0.13, 0.041], [a * 0.05, -0.274, 0.041], 0.009);
        }, at(x + arm, y, h));
        let swing = 10;
        k.when('wall', (e) => { if (Math.hypot(e.x - x, e.y - y) < 0.94) swing = 0; });
        k.each((n) => {
            swing += n.dt;
            lantern.rotation.z = n.calm ? 0 : 0.46 * Math.sin(swing * 13) * Math.exp(-swing * 2.4);
        });
    }
    const flakes = k.part((_, b) => {
        for (let j = 0; j < 83; j++) {
            const x = 1.95 * Math.sin(17 * j), y = 0.41 + 6.7 * ((j * 0.618) % 1);
            b.oval('#e5f6ff', at(x, y, 0.3 + j % 13 * 0.23), [0.009, 0.009, 0.009]);
        }
    });
    k.fade(flakes)(0.54);
    k.each((n) => {
        if (n.calm) return;
        flakes.position.set(Math.sin(n.t) * 0.086, -0.23 * (n.t % 4), 0);
    });

    // A ribbon drawn from the actual putt, including off-centre runs.
    const tracks = k.part((b) => b.add(new T.PlaneGeometry(1, 1, 1, 256), snow, [0, 0, 0], undefined, [-Math.PI / 2, 0, 0]));
    const mesh = tracks.children[0] as T.Mesh, geo = mesh.geometry;
    const vertices = geo.getAttribute('position');
    mesh.frustumCulled = false;
    let connected = false, last = -1, index = 0, px = 0, py = 0, pz = 0, width = 0;
    k.each((n) => {
        if (n.since < last) { last = -1; index = 0; }
        const { x, y, z } = n.ball, t = n.on('drift');
        const f = t < 0 ? 0 : k.carried('drift', t);
        const mark = t >= 0 ? f > 0.145 && f < 0.902 :
            y > 1.3 && y < 5.13 && n.on('powder') < 0 && Math.abs(k.floor(x, y) - z) < 0.02;
        if (mark && n.since > last + 0.021 && index < 256) {
            const length = Math.hypot(x - px, y - py);
            const w = t >= 0 ? 0.041 + f * 0.092 : 0.019;
            if (last > 0 && n.since - last < 0.085 && length > 0.001 && length < 0.24) {
                const rx = (y - py) / length, rz = (x - px) / length;
                const j = 6 * index++;
                if (j && connected) {
                    vertices.copyAt(j, vertices, j - 4);
                    vertices.copyAt(j + 1, vertices, j - 1);
                } else {
                    vertices.setXYZ(j, px - rx * width, pz + 0.012, -py - rz * width);
                    vertices.setXYZ(j + 1, px + rx * width, pz + 0.012, -py + rz * width);
                }
                vertices.setXYZ(j + 2, x - rx * w, z + 0.012, -y - rz * w);
                vertices.copyAt(j + 3, vertices, j + 2);
                vertices.copyAt(j + 4, vertices, j + 1);
                vertices.setXYZ(j + 5, x + rx * w, z + 0.012, -y + rz * w);
                vertices.needsUpdate = true;
                if (!n.calm && index % 4 === 0) k.fx.puff(at(x, y, z + 0.02), { colours: [snow, shade], n: 4, size: 0.047, speed: 0.45, life: 0.34 });
                connected = true;
            } else connected = false;
            last = n.since;
            px = x; py = y; pz = z; width = w;
        }
        tracks.visible = n.since >= 0 && n.since < last + 0.95;
        geo.setDrawRange(0, index * 6);
    });
}
