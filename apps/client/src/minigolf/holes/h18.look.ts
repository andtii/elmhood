import * as T from 'three';
import type { P3 } from '../course.ts';
import { look, type Kit } from '../look.ts';
import { onLane, shoot, turnOf } from '../sim.ts';

const tau = Math.PI * 2, sat = (v: number) => Math.min(1, Math.max(0, v));
const ink = '#142439', navy = '#25415b', iron = '#436480', gold = '#eda341', ivory = '#fff0c8';
const tile = '#b84634', red = '#ee5436', pine = '#11746d', water = '#34c7db', lit = '#ffdb71';

export default look({
    colours: { felt: '#9a9187', wall: '#34445d', top: '#edd2a6', flag: '#ff593b', sign: '#173a53', accent: gold, sky: '#373865' },
    decks: { town: { sand: '#a8998a' }, roof: { felt: '#4f8ba5', top: ivory } },
    teeLift: [2.1, 2.09], smooth: true, stay: 5.3,
    rides: { gun: { as: 'none' }, west: { as: 'none' }, east: { as: 'none' }, hay: { as: 'none' },
        tower: { as: 'gutter', colour: water, colour2: gold } },
    cuts: [
        { on: 'gun', snap: true, eye: [-0.38, 0.68, 1.94], at: [1.02, 1.96, 0.839], for: 1.19 },
        { on: 'gun', after: 1.19, eye: [0.46, -1.36, 1.6], follow: true, for: 4.12 },
        { on: 'tower', snap: true, eye: [-1.34, 6.43, 2.45], at: [-1.12, 6.72, 0.35], for: 1.7 },
        { on: 'street', eye: [-0.54, 1.77, 3.17], at: [-0.28, 3.88, 0.29], for: 1.98 },
        { on: 'cup', snap: true, eye: [0, 3.86, 1.61], at: [0, 6.16, 0.02], for: 0.92 },
        { on: 'cup', snap: true, after: 0.92, eye: [-1.28, 2.93, 1.47], at: [-1.55, 5.19, 0.415], for: 1.4 },
        { on: 'cup', snap: true, after: 2.32, eye: [0.264, 2.38, 2.123], at: [1.144, 4.08, 0.644], for: 1.4 },
        { on: 'cup', snap: true, after: 3.72, eye: [-0.26, 1.59, 1.695], at: [0.084, 7.51, 0.855],
            tall: { eye: [-0.46, -3.68, 9.43], at: [0.02, 9.31, 0.16] }, for: 1.7 },
    ],
    slow: [{ on: 'gun:end', for: 1.15, rate: 0.66 }],
    build(k) {
        let home = Infinity;
        k.when('cup', (e) => { home = e.t; });
        k.each((n) => { if (n.since < 0) home = Infinity; });
        k.each((n) => k.fx.night(T.MathUtils.smoothstep(n.since - home, 0, 1)));
        paving(k);
        yard(k);
        battery(k);
        square(k);
        town(k, () => home);
    },
});

function paving(k: Kit) {
    const { at, still: m } = k;
    const stone = (points: [number, number][], colour: string) => {
        if (!points.every(([x, y]) => onLane(k.hole, x, y))) return;
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(points.flatMap(([x, y]) => at(x, y, k.floor(x, y, 'town') + 0.002)), 3));
        g.setIndex([0, 1, 2, 0, 2, 3]);
        g.computeVertexNormals();
        m.add(g, colour, [0, 0, 0]);
    };
    const colours = ['#d3c4b1', '#c5b6a6', '#cdbdab'];
    // Short, staggered stones round the target. Leave the pond, straw and painted circles free.
    const [x, y] = k.hole.cup;
    for (let j = 0; j < 11; j++) {
        const r = 0.09 + j * 0.116, n = 12 + j * 4;
        for (let i = 0; i < n; i++) {
            const a = (i + (j % 2) / 2) * tau / n, b = a + tau / n - 0.007;
            const pt = (s: number, t: number): [number, number] => [x + s * Math.cos(t), y + s * Math.sin(t)];
            const p = [pt(r, a), pt(r + 0.11, a), pt(r + 0.11, b), pt(r, b)];
            if (p.some(([u, v]) => v < 5.04 || Math.hypot(u + 1.42, v - 5.56) < 0.35 || (u > 1.31 && v < 5.95))) continue;
            stone(p, j === 10 ? ivory : colours[(i * 13 + j) % 3]!);
        }
    }
    for (let j = 0; j < 20; j++) {
        const v = 1.96 + j * 0.142;
        for (let i = 0; i < 16; i++) {
            const u = -2 + (i + (j % 2) / 2) * 0.213;
            if (v < 2.29 && u < -0.75) continue;
            const gutter = !onLane(k.hole, u - 0.19, v) || !onLane(k.hole, u + 0.39, v);
            stone([[u, v], [u + 0.205, v], [u + 0.205, v + 0.135], [u, v + 0.135]], gutter ? ivory : colours[(i + 2 * j) % 3]!);
        }
    }
    for (const [px, py, a] of [[-1.719, 7.024, 0.44], [0.906, 7.268, -0.51]] as const) {
        for (const s of [-1, 1]) m.block(ink, at(px + s * 0.13 * Math.cos(a), py + s * 0.13 * Math.sin(a), 0.04), [0.035, 0.102, 0.11], [0, a, 0]);
        m.block('#ad593b', at(px, py, 0.101), [0.375, 0.028, 0.153], [0, a, 0]);
        m.block('#e18b4b', at(px - 0.061 * Math.sin(a), py + 0.061 * Math.cos(a), 0.168), [0.375, 0.136, 0.023], [0, a, 0]);
    }
}

function yard(k: Kit) {
    const { still: m, at } = k;
    const edge = k.hole.decks![0]!.ring;
    // Granite sleepers carry the high yard. Follow the outside of its kerb.
    for (const j of [30, 31, 32, 0, 1, 2, 3, 4, 5, 6, 7]) {
        const [x, y] = edge[j]!, [u, v] = edge[(j + 1) % edge.length]!;
        const len = Math.hypot(u - x, v - y), a = Math.atan2(v - y, u - x), n = Math.ceil(len / 0.34);
        for (let i = 0; i < n; i++) {
            const px = x + (u - x) * (i + 0.5) / n, py = y + (v - y) * (i + 0.5) / n;
            const h = k.floor(px, py) / 3;
            for (let r = 0; r < 3; r++) m.block((r + i) % 2 ? '#586578' : '#687489',
                at(px, py, (r + 0.5) * h - 0.05), [len / n - 0.009, h - 0.007, 0.137], [0, a, 0]);
        }
    }
    const bounds = [[-1.22, 0.39], [-1.4, 0.69], [-1.54, 0.93], [-1.587, 1.066], [-1.61, 1.163],
        [-1.61, 1.16], [-1.61, 1.09], [-1.61, 1.01], [-1.61, 0.926], [-1.61, 0.85]];
    bounds.forEach(([l, r], j) => {
        for (let i = 0; i < 10; i++) {
            const w = (r! - l!) / 10;
            if (j < 4 && Math.abs(l! + w * (i + 0.5) - k.hole.tee[0]) < 0.3) continue;
            m.block(['#adb4bd', '#c2c1c2', '#b0b9c9'][(i * 3 + j + i * j) % 3]!,
                at(l! + w * (i + 0.5), 0.289 + j * 0.175, 0.521), [w - 0.009, 0.004, 0.166]);
        }
    });
    for (const route of [k.hole.ways!.safe, k.hole.ways!.daring]) {
        const shot = route[0]!, street = shot.aim < 0;
        const line = shoot(k.hole, ...k.hole.tee, shot.aim, shot.v, shot.t);
        let last = k.hole.tee;
        for (const q of line.path) {
            if (street ? q.y > 2.26 : q.y > 1.59) break;
            if (Math.hypot(last[0] - q.x, last[1] - q.y) < (last === k.hole.tee ? 0.38 : 0.217)) continue;
            const a = Math.atan2(q.x - last[0], q.y - last[1]);
            for (const s of [-1, 1]) m.block(street ? ivory : pine,
                at(q.x + s * 0.031 * Math.cos(a), q.y - s * 0.031 * Math.sin(a), k.floor(q.x, q.y) + 0.007),
                [0.036, 0.005, 0.094], [0, -a + s * 0.83, 0]);
            last = [q.x, q.y];
        }
    }
    // A round emplacement outside the yard, and a pyramid of spare shot.
    m.add(new T.CylinderGeometry(0.437, 0.51, 0.605, 16), navy, at(1.48, 1.89, 0.202));
    m.add(new T.CylinderGeometry(0.46, 0.46, 0.045, 16), gold, at(1.48, 1.89, 0.515));
    m.block(iron, at(1.58, 1.076, 0.203), [0.546, 0.601, 0.55]);
    m.block(ink, at(1.58, 1.076, 0.522), [0.573, 0.046, 0.568]);
    for (let l = 0; l < 3; l++) for (let i = 0; i < 3 - l; i++) for (let j = 0; j < Math.min(2, 3 - l); j++)
        m.oval(navy, at(1.58 + (i + l / 2 - 1) * 0.169, 1.076 + (j + l / 2 - 1) * 0.169, 0.634 + l * 0.132), [0.087, 0.087, 0.087]);
}

function battery(k: Kit) {
    const { at } = k, gun = k.hole.rides![0]!, [x, y] = gun.mouth;
    const ways = gun.ways.map((w) => {
        const [u, v] = w[w.length - 1]!;
        return -Math.atan2(u - x, v - y);
    });
    // A jib from the parapet supports the gun; a wide shot rolls under it.
    k.still.block(iron, at(1.055, 1.94, 0.653), [0.74, 0.047, 0.075]);
    k.still.block(gold, at(1.352, 1.94, 0.594), [0.072, 0.167, 0.1]);
    const mount = k.part((b) => {
        for (const s of [-1, 1]) {
            b.block(tile, [0.127 * s, 0.01, -0.15], [0.048, 0.141, 0.31]);
            b.add(new T.CylinderGeometry(0.137, 0.137, 0.066, 18), '#803829', [s * 0.176, 0.054, -0.157], undefined, [0, 0, Math.PI / 2]);
            b.add(new T.TorusGeometry(0.132, 0.014, 5, 18), gold, [s * 0.211, 0.054, -0.157], undefined, [0, Math.PI / 2, 0]);
            for (let i = 0; i < 6; i++) b.block('#bd6b39', [s * 0.212, 0.054, -0.157], [0.01, 0.021, 0.247], [i * Math.PI / 6, 0, 0]);
            b.oval(gold, [s * 0.221, 0.054, -0.157], [0.032, 0.049, 0.049]);
        }
    }, at(x, y, 0.722));
    // Cut the top and the near cheek away. The lifted ball runs between the brass lips.
    const tube = k.part((b) => {
        for (let j = 0; j < 8; j++) {
            const a = (j - 3.5) * 0.42, sn = Math.sin(a), cs = Math.cos(a);
            b.block(j % 2 ? navy : ink, [sn * 0.097, -cs * 0.097, -0.376], [0.048, 0.02, 0.546], [0, 0, a]);
            for (const z of [-0.123, -0.49, -0.637])
                b.block(gold, [sn * 0.107, -cs * 0.107, z], [0.054, 0.038, 0.046], [0, 0, a]);
        }
        for (const s of [-1, 1]) b.block(gold, [s * 0.099, 0.012, -0.32], [0.024, 0.024, 0.65]);
    });
    mount.add(tube);
    tube.rotation.x = Math.atan2(0.39, 0.54);
    const lid = k.part((b) => {
        b.block(iron, [0, 0.065, 0], [0.197, 0.126, 0.028]);
        b.block(gold, [0, 0.121, 0], [0.21, 0.022, 0.04]);
    });
    mount.add(lid);
    lid.position.set(0, -0.07, 0.09);
    const fuse = k.part((b) => b.block('#bc9162', [0, 0.077, 0], [0.025, 0.16, 0.025]));
    const ember = k.part((_, g) => g.oval('#ffab39', [0, 0, 0], [0.034, 0.034, 0.034]));
    mount.add(fuse, ember);
    fuse.position.set(0.136, 0.051, 0.063);
    const signal = k.part((b) => {
        b.stick(ink, [0, 0, 0], [0, 0.412, 0], 0.025);
        b.add(new T.CylinderGeometry(0.133, 0.133, 0.076, 18), ink, [0, 0.43, 0], undefined, [Math.PI / 2, 0, 0]);
        b.add(new T.TorusGeometry(0.126, 0.015, 5, 18), gold, [0, 0.43, 0.04]);
    }, at(1.197, 1.531, 0.538));
    const yes = k.part((_, g) => {
        g.add(new T.CircleGeometry(0.108, 24), '#23ff89', [0, 0.43, 0.043]);
        g.block(ink, [-0.039, 0.413, 0.05], [0.062, 0.025, 0.01], [0, 0, -0.83]);
        g.block(ink, [0.02, 0.433, 0.05], [0.125, 0.025, 0.01], [0, 0, 0.89]);
    });
    const no = k.part((_, g) => {
        g.add(new T.CircleGeometry(0.108, 24), '#ff873b', [0, 0.43, 0.043]);
        g.block(ink, [0, 0.43, 0.049], [0.145, 0.037, 0.012]);
    });
    signal.add(yes, no);
    signal.rotation.y = -0.56;
    let entry = 0;
    k.when('gun', (e) => {
        entry = e.t;
        k.sound.tone(173, 0.079, 0.2, 'square', 0.22, 0.44);
        k.sound.hiss(0.78, 0.13, 3740, 2, 0.33);
    });
    k.when('gun:end', (e) => {
        k.fx.shake(0.37);
        k.fx.puff(at(e.x, e.y, e.z), { n: 7, colours: ['#787f88', '#9095a2'], life: 0.43, speed: 0.66, spread: 1 });
        k.sound.tone(109, 0.56, 0.36, 'triangle', 0, 0.27);
        k.sound.hiss(0.36, 0.34, 227, 1);
    });
    const gesture = gunner(k);
    const smoke = k.part((b) => {
        b.add(new T.TorusGeometry(0.13, 0.019, 6, 24), '#e3e7ed', [0, 0, 0]);
    });
    mount.add(smoke);
    smoke.rotation.x = tube.rotation.x;
    const fade = k.fade(smoke);
    let last = -1;
    k.each((n) => {
        const t = n.on('gun'), fired = n.on('gun:end');
        const index = turnOf(ways.length, gun.every, t < 0 ? n.t + 0.35 : n.t - n.since + entry);
        const good = index === 1 || index === 3;
        if (index !== last && last >= 0 && t < 0) k.sound.tone(good ? 780 : 398, 0.063, 0.056, 'triangle');
        last = index;
        yes.visible = good;
        no.visible = !good;
        mount.rotation.y = ways[index]!;
        lid.rotation.x = sat(1 - t * 5) * Math.PI / 2;
        const burn = sat((t - 0.33) / 0.79);
        fuse.scale.y = 1 - burn;
        ember.visible = t > 0.32 && burn < 1;
        ember.position.copy(fuse.position).y += 0.155 * (1 - burn);
        const kick = fired < 0 || n.calm ? 0 : sat(1 - fired * 4);
        tube.position.z = kick * 0.085;
        tube.scale.x = 1 + (n.calm ? 0 : sat((t - 0.77) * 1.3) * sat((1.54 - t) * 3) * 0.32);
        smoke.visible = fired >= 0 && fired < 0.55;
        if (smoke.visible) {
            smoke.position.set(0, 0.36 + fired * 0.24, -0.54 - fired * 0.29);
            smoke.scale.setScalar(1 + fired * 2);
            fade(1 - fired / 0.55);
        }
        gesture(t, fired, good, n.calm);
    });
}

function gunner(k: Kit) {
    const coat = '#14837b', skin = '#faac77';
    const body = k.part((b) => {
        for (const s of [-1, 1]) {
            b.oval(ink, [s * 0.091, 0.058, 0.046], [0.081, 0.071, 0.131], undefined, 1);
            b.oval(coat, [s * 0.144, 0.278, 0], [0.069, 0.084, 0.088]);
        }
        b.oval(coat, [0, 0.233, 0], [0.183, 0.191, 0.149], undefined, 2);
        b.add(new T.CylinderGeometry(0.178, 0.173, 0.048, 16), ink, [0, 0.18, 0], [1, 1, 0.81]);
        b.block(gold, [0, 0.18, 0.148], [0.064, 0.042, 0.02]);
        for (const h of [0.26, 0.315]) b.oval(gold, [0, h, 0.147], [0.018, 0.018, 0.014]);
        b.oval(skin, [0, 0.514, 0], [0.181, 0.17, 0.171], undefined, 2);
        for (const s of [-1, 1]) {
            b.oval('#e67658', [s * 0.111, 0.471, 0.123], [0.044, 0.029, 0.019]);
            b.oval(ivory, [s * 0.067, 0.526, 0.147], [0.05, 0.062, 0.028], undefined, 1);
            b.oval(ink, [s * 0.065 - 0.012, 0.522, 0.172], [0.024, 0.036, 0.013], undefined, 1);
            b.oval(ivory, [s * 0.065 - 0.019, 0.537, 0.183], [0.008, 0.008, 0.006]);
            b.oval(iron, [s * 0.187, 0.536, 0], [0.05, 0.104, 0.091]);
            b.oval(gold, [s * 0.221, 0.534, 0], [0.023, 0.063, 0.059]);
        }
        b.oval('#ed8b52', [0, 0.475, 0.167], [0.036, 0.031, 0.034], undefined, 1);
        b.oval(ink, [0, 0.422, 0.147], [0.038, 0.021, 0.009]);
        b.add(new T.SphereGeometry(0.246, 20, 9, 0, tau, 0, 1.53), '#296392', [0, 0.582, 0], [1, 0.88, 1]);
        b.add(new T.CylinderGeometry(0.246, 0.258, 0.038, 20), gold, [0, 0.586, 0]);
        for (const s of [-1, 1]) {
            b.add(new T.TorusGeometry(0.069, 0.015, 6, 14), ink, [s * 0.085, 0.673, 0.209]);
            b.add(new T.CircleGeometry(0.067, 14), water, [s * 0.085, 0.673, 0.21]);
            b.block(ivory, [s * 0.085 - 0.017, 0.69, 0.214], [0.018, 0.055, 0.008], [0, 0, -0.55]);
        }
    }, k.at(1.213, 2.13, 0.541));
    const arms = [-1, 1].map((s) => k.part((b) => {
        b.oval(coat, [0, 0.103, 0], [0.053, 0.136, 0.055], undefined, 1);
        b.add(new T.CylinderGeometry(0.064, 0.067, 0.044, 10), ivory, [0, 0.195, 0]);
        b.oval(gold, [0, 0.275, 0], [0.079, 0.087, 0.07], undefined, 1);
        b.oval('#ffca54', [-s * 0.061, 0.254, 0.028], [0.039, 0.051, 0.03]);
    }, [s * 0.16, 0.27, 0]));
    body.add(...arms);
    return (t: number, fired: number, good: boolean, calm: boolean) => {
        const cover = sat((t - 0.24) * 4) * sat((1.85 - t) * 5), watch = sat((fired - 0.15) * 3);
        const land = sat((fired - 1.14) * 5), jump = !calm && good ? Math.max(0, Math.sin((fired - 1.16) * 8)) * land * sat((1.6 - fired) * 6) : 0;
        body.position.y = 0.541 + jump * 0.15;
        body.rotation.y = -0.79 - 1.15 * watch;
        body.rotation.z = good ? 0 : land * 0.13;
        arms.forEach((g, j) => {
            const s = j ? 1 : -1;
            g.rotation.z = -s * (2.49 - 2.11 * cover - watch * (j ? 2.11 : 0.44) + land * (good ? (j ? 1 : -0.96) : (j ? 1.19 : -0.53)));
            g.rotation.x = j ? watch * (0.77 + land * (good ? -0.29 : 0.77)) : 0.21;
        });
    };
}

function square(k: Kit) {
    const { at, still: m } = k;
    const [x, y] = k.hole.cup;
    for (const [j, r] of [0.19, 0.422, 0.653].entries()) {
        const g = new T.RingGeometry(r - 0.033, r + 0.033, 48, 2);
        g.rotateX(-Math.PI / 2);
        const p = g.getAttribute('position');
        for (let i = 0; i < p.count; i++) p.setY(i, k.floor(x + p.getX(i), y - p.getZ(i)) + 0.004);
        g.computeVertexNormals();
        m.add(g, j === 1 ? ivory : red, at(x, y));
    }
    // A flat splash pool, with the rushes outside its retaining wall.
    for (const [r, c, h] of [[0.35, ivory, 0.002], [0.318, '#198caa', 0.003], [0.27, water, 0.004]] as const)
        m.add(new T.CircleGeometry(r, 24), c, at(-1.42, 5.56, h), undefined, [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < 7; i++) {
        const px = -1.99 - 0.078 * Math.sin(i * 3), py = 5.18 + i * 0.075, h = 0.18 + 0.075 * Math.cos(i * 2);
        m.stick(pine, at(px, py, -0.1), at(px, py, h), 0.014);
        m.oval('#97402f', at(px, py, h), [0.023, 0.068, 0.022]);
    }
    // A spill of straw on the square, with round bales outside the kerb.
    for (let j = 0; j < 2; j++) m.add(new T.CircleGeometry(0.208 - 0.04 * j, 17), j ? '#ffc950' : '#dc9534',
        at(1.52, 5.66, 0.004 + j * 0.001), undefined, [-Math.PI / 2, 0, 0]);
    for (let j = 0; j < 2; j++) {
        const py = 5.547 + j * 0.286;
        m.add(new T.CylinderGeometry(0.14, 0.14, 0.158, 16), '#e59b30', at(2.093, py, 0.134), undefined, [0, 0, Math.PI / 2]);
        m.add(new T.CylinderGeometry(0.115, 0.115, 0.173, 16), '#ffcd64', at(2.093, py, 0.134), undefined, [0, 0, Math.PI / 2]);
    }
    const bale = k.part((b) => {
        b.add(new T.CylinderGeometry(0.149, 0.149, 0.175, 16), '#ffcf58', [0, 0, 0], undefined, [0, 0, Math.PI / 2]);
        for (const s of [-1, 1]) b.add(new T.CylinderGeometry(0.155, 0.155, 0.017, 16), '#a56527', [s * 0.05, 0, 0], undefined, [0, 0, Math.PI / 2]);
        for (let i = 0; i < 17; i++) {
            const a = i * 2.4;
            b.block(i % 2 ? lit : gold, [-0.074, 0.139 * Math.cos(a), 0.139 * Math.sin(a)], [0.012, 0.119, 0.012], [a, 0, 0.5]);
        }
    }, at(2.093, 5.69, 0.39));
    m.add(new T.ConeGeometry(0.107, 0.108, 12), red, at(-1.277, 6.579, 0.936));
    m.oval(gold, at(-1.277, 6.579, 1.003), [0.036, 0.036, 0.036]);
    m.stick(ink, at(-1.277, 6.579, 0.666), at(-1.277, 6.579, 0.967), 0.04);
    m.add(new T.CylinderGeometry(0.288, 0.294, 0.62, 16), '#527e99', at(-1.12, 6.72, 0.316));
    for (const h of [0.094, 0.466, 0.603]) m.add(new T.CylinderGeometry(0.305, 0.305, 0.035, 16), ivory, at(-1.12, 6.72, h));
    for (let j = 0; j < 10; j++) {
        const a = j * tau / 10;
        m.block(lit, at(-1.12 + 0.295 * Math.sin(a), 6.72 - 0.295 * Math.cos(a), 0.531), [0.073, 0.078, 0.014], [0, a, 0]);
    }
    k.each((n) => {
        const t = sat(n.on('hay') * 1.53);
        bale.position.y = 0.39 + (n.calm ? 0 : 0.199 * Math.sin(Math.PI * t));
        bale.rotation.z = t * Math.PI * 2;
    });
    k.when('pond', (e) => {
        k.fx.drops(at(e.x, e.y, 0), { colours: [water, ivory], life: 0.49, speed: 1.37 });
        k.sound.tone(574, 0.21, 0.16, 'sine', 0, 2);
    });
    k.when('hay', (e) => {
        k.fx.crumbs(at(e.x, e.y, 0), { colours: [gold, lit], speed: 0.97, life: 0.49 });
        k.sound.hiss(0.39, 0.17, 1430, 1);
        k.sound.tone(138, 0.16, 0.19, 'triangle', 0, 0.52);
    });
    k.when('tower', () => {
        k.sound.tone(482, 0.43, 0.15, 'sine');
        k.sound.tone(968, 0.25, 0.055, 'sine');
        k.sound.hiss(1.13, 0.071, 1940, 1, 0.22);
    });
    for (const id of ['east', 'west']) k.when(id, () => {
        k.fx.ring(at(x, y, 0.01), lit, 0.86);
        k.sound.tone(146, 0.19, 0.29, 'triangle', 0, 0.56);
        k.sound.tone(698, 0.37, 0.16, 'sine', 0.07);
    });
}

function town(k: Kit, home: () => number) {
    const { at, still: m } = k;
    // South-facing gables. Each foundation goes down to the table.
    const lots: P3[] = [
        [-1.77, 3.98, 0.364], [-1.389, 4.26, 0.246], [-1.042, 4.41, 0.125],
        [-0.603, 4.514, 0.08], [-0.229, 4.67, 0.082],
        [-0.228, 2.869, 0.481], [0.18, 2.806, 0.507], [0.58, 2.768, 0.484],
        [0.206, 3.235, 0.393], [0.642, 3.39, 0.356], [1.029, 3.53, 0.287],
        [1.371, 3.846, 0.196], [1.562, 4.317, 0.156], [1.568, 4.727, 0.096],
        [-1.945, 2.174, 0.508], [-1.939, 2.646, 0.485],
        [1.978, 6.847, 0.034], [1.59, 7.212, 0.034],
    ];
    // Dark meadow beneath the town, with stone steps in both bays.
    m.block('#224f58', at(0, 4.97, -0.054), [4.51, 0.091, 5.13]);
    m.add(new T.CylinderGeometry(0.61, 0.694, 0.198, 24), '#387f6b', at(1.382, 2.926, 0.063), [1.32, 1, 1.06]);
    m.block('#32655c', at(-1.165, 4.592, -0.006), [1.972, 0.108, 0.576]);
    const stacks: P3[] = [];
    const lightZones: number[] = [];
    const windows = k.part((_, light) => {
        lots.forEach(([x, y, foot], j) => {
            const station = j === 3, high = j === 4 || j === 13;
            const w = station ? 0.457 : high ? 0.29 : 0.243 + (j % 3) * 0.023, d = j === 4 ? 0.197 : 0.253;
            const h = high ? 0.328 : station ? 0.209 : 0.17 + (j % 4) * 0.019;
            const colour = ['#cc5e51', '#e49963', '#479692', '#edac58', '#d96348', '#588cc3'][j % 6]!;
            const roof = ['#4b6986', '#ac493d', '#875039'][j % 3]!;
            m.block('#415465', at(x, y, foot / 2 - 0.05), [w + 0.038, foot + 0.101, d + 0.04]);
            m.block(colour, at(x, y, foot + h / 2), [w, h, d]);
            const face = y - d / 2;
            for (const s of [-1, 1]) {
                m.block(ivory, at(x + (w / 2 - 0.009) * s, face, foot + h / 2), [0.019, h, 0.017]);
                const a = 0.51, e = w / 4 + 0.012;
                m.block(roof, at(x + s * e, y, foot + h + Math.tan(a) * (w / 2 - e)), [2 * e / Math.cos(a) + 0.004, 0.031, d + 0.044], [0, 0, -s * a]);
                for (const [dx, dy, rot] of [[s * w * 0.293, -d / 2, 0], [s * w / 2, 0, Math.PI / 2]] as const) {
                    const z = foot + h * 0.604;
                    m.block(ink, at(x + dx, y + dy, z), [0.079, 0.093, 0.015], [0, rot, 0]);
                    lightZones.push((j * 3 + s) % 7 === 0 ? 0 : Math.floor(y));
                    light.block(lit, at(x + dx + 0.011 * s * Math.sin(rot), y + dy - 0.011 * Math.cos(rot), z),
                        [0.057, 0.067, 0.006], [0, rot, 0]);
                }
            }
            // A triangular prism closes both gables under the two slopes.
            m.add(new T.CylinderGeometry(1, 1, d, 3), colour, at(x, y, foot + w * 0.093 + h),
                [w / Math.sqrt(3), 1, w * 0.186], [-Math.PI / 2, 0, 0]);
            m.block(ink, at(x, face - 0.006, foot + 0.065), [0.061, 0.13, 0.016]);
            if (j !== 4) m.block(j % 2 ? pine : tile, at(x, face - 0.016, foot + 0.058), [0.046, 0.111, 0.014]);
            if (j !== 13) stacks.push(at(x - 0.066, y + 0.045, foot + h + 0.067));
        });
    });
    const chimneys = k.part((b) => {
        for (const p of stacks) b.block(iron, p, [0.044, 0.139, 0.041]);
    });
    const pane = (windows.children[0] as T.Mesh).geometry, tint = pane.getAttribute('color');
    const amber = new T.Color(lit), dark = new T.Color('#172d49');
    const door = k.part((b) => b.block(water, [0.025, 0, 0], [0.05, 0.124, 0.012]), at(-0.253, 4.554, 0.145));
    m.stick(ink, at(-1.936, 3.174, -0.08), at(-1.936, 3.174, 1.046), 0.021);
    m.add(new T.ConeGeometry(0.11, 0.093, 8), navy, at(-1.936, 3.174, 1.095));
    m.oval(iron, at(-1.936, 3.174, 0.975), [0.067, 0.093, 0.067]);
    const lights = k.pools([
        [-1.47, 3.13, 0.396], [-0.93, 4.09, 0.285], [0.12, 3.94, 0.26], [0.75, 4.26, 0.28],
        [-0.32, 2.28, 0.225], [0.31, 2.153, 0.23], [1.17, 5.53, 0.308],
        [-1.48, 6.14, 0.28], [0.68, 6.89, 0.39], [-0.51, 6.98, 0.281], [-1.37, 1.99, 0.216],
    ], '#ffbb52', 'town');
    k.glow.oval(lit, at(-1.936, 3.174, 0.975), [0.075, 0.098, 0.075]);
    for (const [px, py] of [[-1.749, 6.826], [0.519, 7.437], [1.982, 6.442]] as const) {
        m.stick(ink, at(px, py, -0.03), at(px, py, 0.51), 0.019);
        k.glow.oval(lit, at(px, py, 0.51), [0.071, 0.094, 0.071]);
        m.add(new T.ConeGeometry(0.103, 0.078, 8), navy, at(px, py, 0.614));
    }
    let state = -1, chime = -1;
    k.each((n) => {
        const t = n.since - home(), flying = n.on('gun:end');
        // A distant two-note station chime, only while waiting for a putt.
        const interval = Math.floor(n.t / 21);
        if (chime !== interval && chime >= 0 && n.since < 0) {
            k.sound.tone(523, 0.57, 0.043, 'sine');
            k.sound.tone(392, 0.81, 0.039, 'sine', 0.43);
        }
        chime = interval;
        chimneys.position.y = n.calm ? 0 : -0.086 * sat(flying * 5) * sat((1.22 - flying) * 3);
        const wave = t >= 0 ? Math.min(7, Math.floor(t * 1.82)) : flying >= 0 ? Math.min(5, Math.floor(flying * 2.85)) : 0;
        if (state !== wave) {
            const perPane = tint.count / lightZones.length;
            for (let i = 0; i < tint.count; i++) {
                const c = lightZones[Math.floor(i / perPane)]! <= wave ? amber : dark;
                tint.setXYZ(i, c.r, c.g, c.b);
            }
            tint.needsUpdate = true;
            state = wave;
        }
        lights.material.opacity = 0.05 + 0.52 * sat(t) + 0.23 * sat(1 - Math.hypot(n.ball.x + 1.55, n.ball.y - 3.18));
        door.rotation.y = n.calm ? 0 : -0.94 * sat(1.48 - 2 * Math.hypot(n.ball.x + 0.12, n.ball.y - 4.63));
    });
    railway(k, home);
    finale(k, home);
}

function railway(k: Kit, home: () => number) {
    // At the crossing the rail heads are flush with the road. They climb the embankment on each side.
    const path: P3[] = [
        [-0.74, 4.875, 0.057], [-0.39, 4.875, 0.102], [-0.14, 4.875, 0.132],
        [0.062, 4.875, 0.028], [0.21, 4.875, 0], [0.55, 4.875, 0],
    ];
    for (let i = 0; i < 6; i++) {
        const x = 0.71 + i * 0.108;
        path.push([x, 4.875, k.floor(x, 4.875)]);
    }
    path.push([1.37, 4.875, 0.189], [1.71, 4.875, 0.156], [2.076, 4.967, 0.121], [2.234, 5.29, 0.072],
        [2.253, 5.84, 0.047], [2.246, 6.93, 0.042], [2.03, 7.334, 0.042], [1.51, 7.498, 0.04],
        [0.75, 7.52, 0.04], [-0.63, 7.52, 0.04], [-1.606, 7.46, 0.04], [-2.034, 7.25, 0.04],
        [-2.2, 6.85, 0.04], [-2.215, 5.565, 0.04], [-2.134, 5.102, 0.04], [-1.86, 4.892, 0.04],
        [-1.27, 4.875, 0.04], path[0]!);
    const run = k.track(path, { colour: iron, colour2: '#875239', gauge: 0.072 });
    // The railway viaduct sits on stone piers out beyond the street.
    for (let j = 0; j < 56; j++) {
        const { at: [x, h, z], way } = run(j / 56);
        if (x > -0.07 && x < 1.33 && -z < 5.02) continue;
        k.still.block(navy, [x, h / 2 - 0.016, z], [0.095, h + 0.011, 0.095], [0, Math.atan2(way[0], way[2]), 0]);
    }
    const engine = k.part((b, glow) => {
        b.block(ink, [0, 0.038, 0], [0.119, 0.031, 0.257]);
        b.add(new T.CylinderGeometry(0.051, 0.051, 0.147, 8), pine, [0, 0.098, 0.039], undefined, [Math.PI / 2, 0, 0]);
        b.block(red, [0, 0.113, -0.079], [0.122, 0.124, 0.089]);
        glow.block(lit, [0, 0.129, -0.08], [0.126, 0.052, 0.052]);
        b.block(ink, [0, 0.182, -0.079], [0.141, 0.019, 0.119]);
        b.add(new T.CylinderGeometry(0.035, 0.021, 0.06, 7), ink, [0, 0.16, 0.068]);
        glow.oval(lit, [0, 0.1, 0.136], [0.038, 0.038, 0.01]);
        for (const z of [-0.078, 0.077]) b.add(new T.CylinderGeometry(0.031, 0.031, 0.125, 8), red, [0, 0.037, z], undefined, [0, 0, Math.PI / 2]);
    });
    const bar = k.part((b) => {
        b.block(ink, [0, -0.079, 0], [0.033, 0.212, 0.033]);
        for (let j = 0; j < 6; j++) b.block(j % 2 ? ivory : red, [0, 0.038 + j * 0.069, 0], [0.038, 0.069, 0.039]);
    }, k.at(1.425, 4.616, 0.334));
    k.each((n) => {
        const t = n.since - home(), s = sat((t - 1.21) / 2.91) + 0.126 * sat((t - 4.12) / 0.96);
        const q = run(n.calm ? 0 : s % 1);
        engine.position.set(...q.at);
        engine.rotation.y = Math.atan2(q.way[0], q.way[2]);
        bar.rotation.z = (t > 1 && t < 2) || t > 4.21 ? 1.38 : n.calm ? 0 : 0.13 * sat(1 - Math.abs(n.ball.y - 4.86) * 4) * Math.sin(n.t * 37);
    });
}

function finale(k: Kit, home: () => number) {
    const { at, still: m } = k;
    // Tiny landmarks on the roofs, in the order they answer the train.
    m.add(new T.CylinderGeometry(0.093, 0.159, 0.463, 10), ivory, at(-1.518, 4.528, 0.296));
    m.add(new T.ConeGeometry(0.14, 0.149, 10), tile, at(-1.518, 4.528, 0.591));
    const mill = k.part((b) => {
        for (let j = 0; j < 4; j++) {
            const a = j * Math.PI / 2;
            b.block('#995733', [0.128 * Math.cos(a), 0.128 * Math.sin(a), 0], [0.249, 0.026, 0.024], [0, 0, a]);
            b.block(lit, [0.184 * Math.cos(a), 0.184 * Math.sin(a), 0.016], [0.141, 0.062, 0.016], [0, 0, a]);
        }
        b.oval(red, [0, 0, 0.04], [0.038, 0.038, 0.033]);
    }, at(-1.518, 4.353, 0.527));
    m.add(new T.CylinderGeometry(0.14, 0.107, 0.045, 14), ink, at(0.641, 3.39, 0.653));
    m.block(ink, at(0.819, 3.39, 0.658), [0.126, 0.028, 0.046]);
    const cake = k.part((b) => {
        b.add(new T.CylinderGeometry(0.123, 0.117, 0.027, 14), '#ffcf76', [0, 0, 0]);
        b.add(new T.CylinderGeometry(0.1, 0.1, 0.03, 14), '#cb6f27', [0, 0, 0]);
        b.block('#ffe663', [0.014, 0.023, 0], [0.065, 0.019, 0.05]);
    }, at(0.641, 3.39, 0.692));
    const jets = k.part((_, g) => {
        for (let j = 0; j < 9; j++) {
            const a = tau * j / 9;
            g.add(new T.CylinderGeometry(0.005, 0.018, 0.53, 5), j % 2 ? ivory : water, [0.114 * Math.cos(a), 0.247, -0.114 * Math.sin(a)], undefined, [0, a, -0.4]);
        }
    }, at(-1.42, 5.56, 0));
    const rabbit = k.part((b) => {
        b.oval(ivory, [0, 0.075, 0], [0.114, 0.109, 0.106]);
        for (const s of [-1, 1]) {
            b.oval(ivory, [s * 0.061, 0.226, 0], [0.033, 0.115, 0.029], [0, 0, -s * 0.21]);
            b.block(ink, [s * 0.041, 0.092, 0.095], [0.017, 0.029, 0.018]);
        }
        b.block('#ff7891', [0, 0.059, 0.104], [0.028, 0.019, 0.016]);
    }, at(-1.951, 6.477, 0.104));
    m.add(new T.CylinderGeometry(0.143, 0.124, 0.169, 10), pine, at(-1.951, 6.477, 0.043));
    m.stick(ink, at(1.59, 7.212, 0.23), at(1.59, 7.212, 0.556), 0.013);
    const disco = k.part((_, g) => {
        const d = new T.IcosahedronGeometry(0.156, 0);
        const pos = d.getAttribute('position');
        for (let i = 0; i < pos.count; i += 3) {
            const triangle = new T.BufferGeometry();
            triangle.setAttribute('position', new T.Float32BufferAttribute(pos.array.slice(3 * i, 3 * i + 9), 3));
            triangle.computeVertexNormals();
            g.add(triangle, ['#ef8bec', ivory, water, '#9574ff'][i % 4]!, [0, 0, 0]);
        }
    }, at(1.59, 7.212, 0.558));
    m.block(gold, at(1.787, 5.112, 0.338), [0.056, 0.641, 0.056]);
    const crane = k.part((b) => {
        b.block(gold, [0.078, 0, 0], [0.611, 0.04, 0.048]);
        b.block(iron, [-0.19, 0, 0], [0.116, 0.096, 0.101]);
        b.block(ink, [0.343, -0.109, 0], [0.013, 0.225, 0.013]);
        b.add(new T.CylinderGeometry(0.081, 0.098, 0.072, 10), red, [0.343, -0.226, 0]);
        b.add(new T.CylinderGeometry(0.1, 0.098, 0.022, 10), ink, [0.343, -0.266, 0]);
    }, at(1.787, 5.112, 0.667));
    mill.scale.setScalar(1.19);
    rabbit.scale.setScalar(1.35);
    cake.scale.setScalar(1.18);
    k.when('cup', () => {
        k.sound.tone(741, 0.42, 0.12, 'triangle', 4.1, 1.06);
        k.sound.hiss(0.34, 0.1, 3890, 3, 4.1);
        [392, 494, 587, 659, 784, 988, 1175].forEach((hz, i) => {
            k.sound.tone(hz, i === 6 ? 0.6 : 0.176, 0.12, 'sine', 1.05 + i * 0.529);
        });
    });
    k.each((n) => {
        const t = n.since - home(), flip = sat((t - 2.56) / 0.93);
        // Each close view has its own pool of warm lamplight.
        if (t >= 0.94 && t < 3.88) {
            const left = t < 2.35, u = left ? t - 0.94 : t - 2.35;
            const beam = sat(u * 5) * sat((1.41 - u) * 4);
            k.fx.flash(left ? at(-1.46, 4.84, 0.965) : at(1.35, 3.76, 1.22), '#ffdfac', 0.52 * beam, 1);
        }
        mill.rotation.z = 0.58 + (n.calm ? 0 : sat((t - 1.04) / 1.68) * 2 * tau);
        cake.position.y = 0.692 + Math.sin(flip * Math.PI) * (n.calm ? 0.11 : 0.53);
        cake.rotation.x = n.calm ? 0 : flip * tau;
        jets.scale.y = sat((t - 1.24) * 3);
        jets.visible = jets.scale.y > 0;
        rabbit.scale.y = 1.35 * sat((t - 1.59) * 5);
        rabbit.visible = rabbit.scale.y > 0;
        disco.rotation.y = n.calm ? 0 : sat((t - 3.75) / 1.46) * tau;
        disco.scale.setScalar(0.57 + 0.78 * sat((t - 3.75) * 3));
        crane.rotation.y = Math.PI + (n.calm ? 0 : Math.sin(sat((t - 2.56) / 1.11) * tau) * 0.75);
    });
    cat(k, home);
}

function cat(k: Kit, home: () => number) {
    const fur = '#e28d42';
    const pet = k.part((b) => {
        b.oval(fur, [-0.037, 0.04, 0], [0.105, 0.059, 0.079], undefined, 1);
        b.oval(fur, [0.068, 0.067, 0.028], [0.073, 0.069, 0.06], undefined, 1);
        for (const s of [-1, 1]) {
            b.add(new T.ConeGeometry(0.032, 0.072, 5), fur, [0.068 + s * 0.046, 0.127, 0.027], undefined, [0, 0, -s * 0.27]);
            b.oval(ivory, [0.068 + s * 0.014, 0.046, 0.079], [0.022, 0.017, 0.014]);
            b.block(ink, [0.068 + s * 0.03, 0.075, 0.081], [0.023, 0.005, 0.006]);
            b.oval(ivory, [0.098, 0.009, 0.039 + s * 0.026], [0.048, 0.019, 0.018]);
        }
        b.oval(ink, [0.068, 0.06, 0.096], [0.011, 0.007, 0.006]);
        b.add(new T.TorusGeometry(0.062, 0.016, 5, 14, Math.PI), fur, [-0.07, 0.048, 0.027], undefined, [Math.PI / 2, 0, 0]);
    }, k.at(1.568, 4.727, 0.516));
    const eye = k.part((b) => b.oval(ink, [0, 0, 0], [0.01, 0.014, 0.009]), [0.038, 0.077, 0.082]);
    const yawn = k.part((b) => b.oval('#56232e', [0, 0, 0], [0.016, 0.021, 0.01]), [0.068, 0.03, 0.089]);
    pet.add(eye, yawn);
    k.each((n) => {
        const t = n.since - home(), boom = n.on('gun:end');
        const stretch = Math.sin(Math.PI * sat(t - 2.69));
        eye.visible = boom >= 0 && boom < 0.68;
        yawn.visible = stretch > 0.4;
        pet.scale.set(1.24 + 0.35 * stretch, 1.24 + 0.28 * stretch, 1.24);
    });
}
