import * as T from 'three';
import type { Model } from '../../world/model.ts';
import { look, type Kit } from '../look.ts';
import { postsOf, shoot } from '../sim.ts';

type V = [number, number, number];
const dark = '#190f39', chrome = '#bedaf8', mint = '#47ffdf', lemon = '#ffdf54', pink = '#ff368b', violet = '#9559ff';
const beat = 60 / 104, pi = Math.PI;
function round(m: Model, c: string, p: V, size: V, turn?: V) {
    m.add(new T.SphereGeometry(1, 10, 7), c, p, size, turn);
}
function disc(m: Model, c: string, p: V, r: number, h: number, front = false) {
    m.add(new T.CylinderGeometry(r, r, h, 24), c, p, undefined, front ? [pi / 2, 0, 0] : undefined);
}

function granny(m: Model) {
    const skin = '#ffbd91', hair = '#eee8ff';
    m.add(new T.CylinderGeometry(0.13, 0.235, 0.38, 16), '#f23e86', [0, 0.38, 0]);
    disc(m, lemon, [0, 0.22, 0], 0.233, 0.035);
    round(m, hair, [0, 0.78, -0.035], [0.255, 0.25, 0.2]);
    round(m, hair, [-0.035, 1, -0.08], [0.14, 0.12, 0.13]);
    round(m, skin, [0, 0.74, 0.05], [0.21, 0.2, 0.18]);
    round(m, skin, [0, 0.71, 0.23], [0.04, 0.04, 0.04]);
    round(m, '#b12550', [0, 0.643, 0.203], [0.045, 0.024, 0.014]);
    m.stick(dark, [-0.04, 0.77, 0.236], [0.04, 0.77, 0.236], 0.01);
    for (const s of [-1, 1]) {
        round(m, hair, [s * 0.107, 0.912, 0.125], [0.13, 0.063, 0.073], [0, 0, -s * 0.4]);
        m.add(new T.TorusGeometry(0.076, 0.013, 6, 18), dark, [s * 0.093, 0.77, 0.23]);
        round(m, dark, [s * 0.088, 0.76, 0.216], [0.022, 0.033, 0.018]);
        m.oval(lemon, [s * 0.21, 0.68, 0.08], [0.028, 0.038, 0.028]);
        const hand: V = [s * 0.305, s < 0 ? 0.72 : 0.43, 0.11];
        m.stick(pink, [s * 0.09, 0.49, 0], hand, 0.052);
        round(m, skin, hand, [0.054, 0.068, 0.056]);
        if (s < 0) m.stick(skin, hand, [-0.33, 0.84, 0.11], 0.021);
    }
    for (let i = -3; i <= 3; i++) m.oval('#fff8d5', [i * 0.036, 0.46 + i * i * 0.008, 0.169 - i * i * 0.008], [0.021, 0.021, 0.021]);
    m.add(new T.TorusGeometry(0.073, 0.012, 5, 14), lemon, [0.307, 0.351, 0.116]);
    m.block('#512572', [0.307, 0.268, 0.116], [0.21, 0.16, 0.12]);
    m.block(lemon, [0.307, 0.319, 0.18], [0.215, 0.016, 0.01]);
    m.oval(lemon, [0.307, 0.3, 0.195], [0.025, 0.025, 0.017]);
}

function moose(m: Model) {
    const fur = '#975034', antler = '#ffce86';
    round(m, '#20bfa9', [0, 0.405, 0], [0.206, 0.258, 0.162]);
    round(m, fur, [0, 0.805, 0], [0.21, 0.259, 0.175]);
    round(m, '#d88c55', [0, 0.716, 0.183], [0.23, 0.145, 0.18]);
    for (const s of [-1, 1]) {
        m.stick(antler, [s * 0.09, 0.962, 0], [s * 0.384, 1.086, 0], 0.047);
        for (let j = 0; j < 3; j++) {
            const x = s * (0.214 + 0.082 * j);
            m.stick(antler, [x, 1.02 + 0.03 * j, 0], [x + 0.04 * s, 1.16 + 0.032 * j, 0], 0.031);
        }
        round(m, fur, [s * 0.2, 0.915, 0], [0.114, 0.048, 0.064], [0, 0, s * 0.25]);
        round(m, dark, [s * 0.093, 0.75, 0.347], [0.036, 0.044, 0.017]);
        round(m, '#fffbe5', [s * 0.082, 0.906, 0.143], [0.064, 0.079, 0.047]);
        round(m, dark, [s * 0.076, 0.893, 0.184], [0.029, 0.041, 0.02]);
        m.stick(lemon, [0, 0.34, 0.162], [s * 0.116, 0.585, 0.09], 0.023);
        for (let i = 0; i < 5; i++) m.oval(i % 2 ? chrome : lemon, [s * (0.095 + 0.04 * (i % 2)), 0.262 + i * 0.05, 0.118], [0.025, 0.028, 0.017]);
        const hoof: V = [s * 0.316, 0.53 - s * 0.21, 0.085];
        m.stick(fur, [s * 0.145, 0.506, 0], hoof, 0.049);
        round(m, dark, hoof, [0.065, 0.08, 0.064]);
    }
}

function vacuum(m: Model) {
    disc(m, dark, [0, 0.196, 0], 0.304, 0.18);
    disc(m, '#ff762a', [0, 0.284, 0], 0.312, 0.052);
    disc(m, chrome, [0, 0.324, 0], 0.274, 0.032);
    disc(m, dark, [0, 0.392, 0], 0.177, 0.12);
    disc(m, pink, [0, 0.46, 0], 0.183, 0.034);
    for (const s of [-1, 1]) {
        m.block(mint, [s * 0.079, 0.201, 0.298], [0.043, 0.069, 0.018], [0, s * 0.23, 0]);
        for (let j = 0; j < 5; j++) m.stick('#9252ef', [s * 0.215, 0.131, 0.088], [s * (0.26 + j * 0.03), 0.03, 0.27 - j * 0.05], 0.014);
    }
    m.stick(chrome, [0, 0.46, 0], [-0.084, 0.649, 0], 0.016);
    round(m, lemon, [-0.084, 0.649, 0], [0.053, 0.053, 0.053]);
}


function stage(k: Kit) {
    const m = k.still, g = k.glow, back = -7.76, base = 0.32;
    m.block(dark, [0, 0.01, back], [3.76, 0.62, 0.69]);
    m.block('#633685', [0, 1.21, back - 0.33], [3.76, 1.9, 0.087]);
    for (let j = -11; j <= 11; j++) {
        const h = 0.25 + 0.68 * Math.cos(j * 0.82) ** 2;
        for (let l = 0; l < 9; l++) g.block(l * 0.104 < h ? (l > 6 ? pink : l > 4 ? violet : '#287eab') : '#342259',
            [j * 0.148, 0.4 + l * 0.104, back - 0.28], [0.127, 0.083, 0.023]);
    }
    for (const s of [-1, 1]) {
        m.block(dark, [1.73 * s, 1.22, back], [0.18, 1.86, 0.22]);
        g.block(pink, [1.73 * s, 1.22, back + 0.12], [0.052, 1.86, 0.025]);
        m.block(dark, [1.55 * s, 0.617, back + 0.15], [0.518, 0.6, 0.39]);
        disc(m, chrome, [1.55 * s, 0.61, back + 0.348], 0.218, 0.022, true);
    }
    m.block(dark, [0, 2.19, back], [3.78, 0.2, 0.7]);
    g.block(mint, [0, 2.19, back + 0.357], [3.62, 0.033, 0.022]);
    g.block(pink, [0, 0.252, back + 0.35], [3.72, 0.027, 0.018]);
    const bulbs: V[] = [];
    for (let i = -10; i <= 10; i++) bulbs.push([0.162 * i, 2.13, back + 0.37], [0.162 * i, 0.3, back + 0.36]);
    k.bulbs(bulbs, { size: 0.095, colours: [lemon, pink, mint] });
    let jump = 0;
    const cones = k.part((d) => {
        for (const s of [-1, 1]) {
            disc(d, dark, [s * 1.55, 0, 0], 0.196, 0.052, true);
            d.add(new T.TorusGeometry(0.135, 0.015, 6, 20), violet, [s * 1.55, 0, 0.031]);
            round(d, mint, [s * 1.55, 0, 0.041], [0.091, 0.091, 0.04]);
        }
    }, [0, 0.61, back + 0.38]);
    k.when('wall', () => { jump = 1; });

    // The feet alternate supporting the weight. The little cleaner is copying the others.
    const trio = [granny, moose, vacuum].map((make, i) => {
        const x = (i - 1) * 0.879;
        const body = k.part(make, [x, base, back]);
        const shoes = [-1, 1].map((s) => k.part((d) => {
            d.stick(i === 0 ? '#ffd59f' : '#4d3155', [0, 0.048, 0], [0, i === 2 ? 0.14 : 0.216, 0], 0.044);
            round(d, i ? '#402655' : violet, [0, 0.056, 0.046], [0.077, 0.057, 0.118]);
            d.block(lemon, [0, 0.047, 0.157], [0.075, 0.032, 0.022]);
        }, [x + 0.099 * s, base, back]));
        return { body, shoes, x };
    });
    const mirror = k.part((d, light) => {
        round(d, dark, [0, 0, 0], [0.242, 0.242, 0.242]);
        for (let i = -4; i <= 4; i++) {
            const a = i * 0.323, count = Math.round(20 * Math.cos(a));
            for (let j = 0; j < count; j++) {
                const b = j * pi * 2 / count;
                const p = new T.Vector3(0, 0, 0.247).applyEuler(new T.Euler(-a, b, 0, 'YXZ'));
                light.add(new T.BoxGeometry(0.073, 0.073, 0.009).rotateX(-a).rotateY(b), [chrome, mint, '#ffffff', violet, '#7dc3ff', pink][(j * 7 + i * i) % 6]!, [p.x, p.y, p.z]);
            }
        }
    }, [0.77, 2.58, -7.07]);
    // A top-mounted winch keeps the globe clear of the front beam as it drops.
    m.block(dark, [0.77, 2.62, -7.69], [0.11, 0.92, 0.14]);
    m.block(dark, [0.77, 3.04, -7.39], [0.14, 0.1, 0.74]);
    g.block(mint, [0.77, 3.04, -7.012], [0.11, 0.064, 0.015]);
    const cable = k.part((d) => d.stick(chrome, [0, 0, 0], [0, -1, 0], 0.018), [0.77, 3.04, -7.07]);
    k.each(({ on, dt, ball, calm }) => {
        const t = on('disco'), dance = !calm && t > beat && t < 4.3;
        const beats = (t - beat) / beat;
        const down = t < 0 ? 0 : calm ? 1 : T.MathUtils.smoothstep(t, 0.18, 1);
        mirror.position.y = 2.58 - down * 0.89;
        mirror.rotation.y = calm ? 0 : Math.max(0, t) * 2.9;
        cable.scale.y = 3.04 - mirror.position.y;
        jump = Math.max(0, jump - dt * 5);
        cones.position.z = back + 0.38 + (calm ? 0 : 0.053 * Math.max(jump, dance ? Math.max(0, Math.cos(2 * pi * beats)) : 0));
        trio.forEach(({ body, shoes, x }, i) => {
            const phase = pi * Math.max(0, beats - (i === 2 ? 0.5 : 0));
            const step = dance ? Math.sin(phase) * Math.min(1, (4.3 - t) * 4) : 0;
            body.position.x = x + step * 0.068;
            body.rotation.z = -step * 0.23;
            body.rotation.y = Math.atan2(ball.x - x, Math.max(1.7, 7.76 - ball.y)) * 0.49;
            shoes.forEach((shoe, j) => {
                const side = j * 2 - 1, lift = Math.max(0, side * step);
                shoe.position.set(x + side * (0.099 + lift * 0.067), base + lift * 0.082, back + lift * 0.105);
                shoe.rotation.x = lift * 0.42;
            });
        });
    });
}


function drums(k: Kit) {
    const colours = [pink, lemon, mint, violet, violet], notes = [165, 220, 330, 247, 294];
    let ticks = 0;
    const wheel = k.part((d) => {
        disc(d, dark, [0, 0, 0], 0.225, 0.054, true);
        for (let j = 0; j < 12; j++) {
            const a = pi * j / 6;
            d.block(colours[j % 3]!, [0.147 * Math.sin(a), 0.147 * Math.cos(a), 0.034], [0.048, 0.11, 0.02], [0, 0, -a]);
        }
        disc(d, lemon, [0, 0, 0.039], 0.055, 0.018, true);
    }, [-1.57, 1.24, -7.52]);
    k.still.stick(chrome, [-1.57, 0.87, -7.55], [-1.57, 1.26, -7.55], 0.032);
    k.glow.oval(lemon, [-1.57, 1.48, -7.48], [0.034, 0.054, 0.022]);
    k.each(({ dt, calm }) => { wheel.rotation.z += (-ticks * pi / 6 - wheel.rotation.z) * (calm ? 1 : Math.min(1, dt * 12)); });
    postsOf(k.hole).forEach(({ at: [x, y], r }, i) => {
        const c = colours[i]!, side = i === 1 ? 1 : -1, h = k.floor(x, y);
        const drum = k.post(i, (m) => {
            disc(m, dark, [0, 0.061, 0], r, 0.18);
            disc(m, c, [0, 0.064, 0], r + 0.001, 0.064);
            disc(m, chrome, [0, 0.148, 0], r, 0.027);
            disc(m, dark, [0, 0.169, 0], r * 0.94, 0.023);
            disc(m, c, [0, 0.185, 0], r * 0.77, 0.017);
            disc(m, dark, [0, 0.195, 0], r * 0.54, 0.009);
            for (let j = 0; j < 10; j++) {
                const a = j * pi / 5;
                m.oval(chrome, [r * 0.854 * Math.sin(a), 0.181, r * 0.854 * Math.cos(a)], [0.014, 0.008, 0.014]);
            }
        });
        const at = k.at(x, y, h + 0.204);
        for (let j = 0; j <= (i < 3 ? i : 0); j++) {
            k.glow.block(c, [x + (j - i / 2) * (i < 3 ? 0.064 : 0), at[1], -y], [0.039, 0.011, i < 3 ? 0.152 : 0.105], [0, 0, 0.013]);
        }
        for (let j = 0; j < 4; j++) {
            const by = y + r + 0.076 + j * 0.039;
            k.still.block('#32184a', k.at(x, by, k.floor(x, by) + 0.003), [0.293 - j * j * 0.012, 0.004, 0.014], [i === 2 ? 0 : 0.09, 0, 0]);
        }
        const pad = i < 3 ? k.part((_, light) => {
            light.block(c, [0, 0, 0], [0.035, 0.128, 0.191]);
            light.block('#fff4cf', [0, 0.066, 0], [0.036, 0.009, 0.153]);
        }, k.at(x + side * (r + 0.019), y, h + 0.072)) : undefined;
        const lamps: V[] = [];
        for (let j = 0; j < 18; j++) {
            const a = pi * j / 9;
            lamps.push(k.at(x + r * 0.69 * Math.cos(a), y + r * 0.69 * Math.sin(a), h + 0.202));
        }
        const lights = k.bulbs(lamps, { colours: [c], size: 0.082 });
        let age = 10;
        function hit() {
            ticks++;
            age = 0;
            k.fx.ring(at, c, 0.47);
            k.fx.sparks(at, { colours: [c, lemon], n: 12, life: 0.28, speed: 1.18, size: 0.045 });
            k.sound.tone(notes[i]!, 0.24, 0.22, 'triangle', 0, 0.82);
        }
        k.when('post', (e) => { if (i === e.i) hit(); });
        for (const id of [['centre', 'bass'], ['snare'], ['soft', 'bell']][i] ?? []) k.when(id, hit);
        k.each(({ dt, calm, on }) => {
            age += dt;
            const pulse = Math.max(0, 1 - age / 0.31);
            drum.rotation.y = calm ? 0 : side * pulse * 0.62;
            if (!calm && age <= dt && i < 3) k.fx.flash(at, c, 0.64, 0.23);
            lights.bright = calm ? 0.55 : on('disco') >= 0 && on('disco') < beat ? 0.04 : 0.24 + 1.5 * pulse;
            if (pad) pad.position.x = x + side * (r + 0.019 - 0.029 * Math.max(0, 1 - Math.abs(age - 0.075) / 0.075));
        });
    });
}


function danceFloor(k: Kit) {
    // Follow the measured roll, including the bank. Leave the suggested line visible down the middle.
    const h = k.hole;
    const posts = postsOf(h);
    for (const [i, route] of [h.ways!.safe, h.ways!.daring].entries()) {
        const { aim, v, t } = route[0]!, { path } = shoot(h, ...h.tee, aim, v, t, 0);
        let last = path[0]!;
        for (const p of path) {
            if (Math.hypot(p.x - last.x, p.y - last.y) < 0.364) continue;
            const a = Math.atan2(p.x - last.x, p.y - last.y);
            last = p;
            if (p.y > 6.12 || Math.abs(p.x) > 1.8 || (i && h.rides!.some(({ mouth: [x, y] }) => Math.hypot(x - p.x, y - p.y) < 0.21))) continue;
            const point = (side: number, along: number): V => {
                const x = p.x + side * Math.cos(a) + along * Math.sin(a), y = p.y - side * Math.sin(a) + along * Math.cos(a);
                return k.at(x, y, k.floor(x, y) + 0.008);
            };
            for (const s of [-1, 1]) k.glow.stick(i ? pink : mint, point(s * 0.091, -0.058), point(s * 0.018, 0.017), 0.019);
        }
    }
    const flecks = k.part((_, light) => {
        for (let j = 0; j < 42; j++) {
            const x = 1.24 * Math.sin(j * 2.4), y = 0.81 + 0.95 * ((j * 17) % 42) / 42;
            const c = ['#fff8df', mint, pink][j % 3]!;
            light.add(new T.CircleGeometry(0.026 + 0.014 * (j % 3), 8), c, [x, y, -8.01]);
            if (j % 2) light.add(new T.CircleGeometry(0.035, 8).rotateX(-pi / 2), c, [x * 0.91, 0.252, -4.77 - 0.69 * y]);
        }
    });
    const panels = k.part((_, light) => {
        for (let j = 0; j < 19; j++) for (let a = -5; a <= 5; a++) {
            const x = a * 0.352, y = 0.812 + j * 0.352;
            if (y < 1.95 && (x < -y + 0.085 || x > 0.75 + y * 0.5) || y > 5.25 && Math.hypot(x, y - 5.25) > 1.85) continue;
            if (Math.hypot(x - h.cup[0], y - h.cup[1]) < 1 || posts.some(({ at: [u, w], r }) => Math.hypot(x - u, y - w - r - 0.05) < 0.408)) continue;
            const z = k.floor(x, y);
            const tilt = Math.atan((k.floor(x, y + 0.15) - k.floor(x, y - 0.15)) / 0.3);
            light.add(new T.PlaneGeometry(0.328, 0.328), [pink, '#237fff', violet, '#08d5df'][(j + a * a + 2 * a + 4) % 4]!, k.at(x, y, z + 0.003), undefined, [tilt - pi / 2, 0, 0]);
        }
    });
    const colours = (panels.children[0] as T.Mesh).geometry.getAttribute('color'), original = colours.array.slice();
    const around = k.pool(...h.cup, 0.53, lemon);
    const spot = k.pool(0, 5.5, 0.26, '#fffdf0');
    let last = -1, previous = -1;
    k.each(({ ball, on, calm }) => {
        const t = on('disco'), b = (t - beat) / beat, active = t >= beat && t < 4.3;
        flecks.visible = active;
        if (active && !calm) flecks.position.x = 0.31 * Math.sin(b * 1.8);
        const level = t < 0 ? 0.055 : calm ? 0.37 : t < beat ? 0.006 : active ? 0.57 : 0.24;
        if ((active && !calm) || previous !== level) {
            previous = level;
            for (let i = 0; i < colours.count; i++) {
                const a = Math.floor(i / 6), q = level * (calm || !active ? 1 : 1 + 0.65 * Math.cos(pi * (b + a * 0.72)));
                colours.setXYZ(i, original[i * 3]! * q, original[i * 3 + 1]! * q, original[i * 3 + 2]! * q);
            }
            colours.needsUpdate = true;
        }
        around.material.opacity = active ? 0.49 : 0.32;
        spot.visible = t >= beat && ball.y > 4.95;
        spot.position.set(ball.x, ball.z - k.floor(0, 5.5) + 0.004, 5.5 - ball.y);
        spot.material.opacity = 0.69 * T.MathUtils.smoothstep(Math.hypot(ball.x - h.cup[0], ball.y - h.cup[1]), 0.15, 0.31);
        if (t < 0) last = -1;
        if (active && Math.floor(b) > last) {
            last = Math.floor(b);
            k.sound.tone(138, 0.14, 0.28, 'sine', 0, 0.36);
            k.sound.tone([65, 65, 98, 82][last % 4]!, 0.28, 0.23, 'triangle');
            if (last % 2) for (const delay of [0, 0.022, 0.039]) k.sound.hiss(0.083, 0.138, 1850, 1.4, delay);
            // the tune, high enough for a phone; the vacuum cleaner beeps it after the others, half a beat late as it dances
            const hz = [440, 523, 587, 659, 587, 784, 880][last % 7]!;
            k.sound.tone(hz, 0.2, 0.13, 'triangle');
            k.sound.tone(hz, 0.09, 0.075, 'triangle', beat / 4);
            k.sound.tone(hz * 2, 0.085, 0.035, 'square', beat / 2, 1.06);
        }
    });
}

export default look({
    decks: { floor: { sand: '#90509b' } }, smooth: true, teeLift: [1.65, 0.82],
    colours: { felt: '#313366', wall: '#512582', top: '#73eaff', flag: '#ffac22', sign: '#312073', accent: '#fc5787', sky: '#413f78' },
    rides: { centre: { as: 'none' }, soft: { as: 'none' }, bass: { as: 'none' }, snare: { as: 'none' }, bell: { as: 'none' } },
    cuts: [{ on: 'disco', after: 0.39, for: 3.21, eye: [0.61, 2.55, 2.54], at: [-0.04, 6.5, 0.88] },
        { on: 'disco', after: 3.6, for: 1.2, eye: [-1.12, 5.24, 2.12], at: [-1.12, 6.48, 0.23] }],
    build(k) {
        stage(k);
        drums(k);
        danceFloor(k);
    },
});
