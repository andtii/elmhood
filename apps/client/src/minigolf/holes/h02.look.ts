import * as T from 'three';
import { ready } from '../sim.ts';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#b9e2dd', top: '#ffffff', wall: '#174d86', accent: '#fd7c22', sign: '#123959', flag: '#ef3c56' },
    decks: { pool: { felt: '#109ec2', top: '#ffffff', wall: '#174d86' } },
    rides: { lift: { as: 'slide', legs: false } },
    slow: [{ on: 'lift:end', for: 0.48, rate: 0.5 }],
    cuts: [
        { on: 'neck', for: 4.5, eye: [2.4, 3.65, 3.6] },
        { on: 'lift', for: 1.5, follow: true, eye: [0.12, -1.36, 0.61] },
        { on: 'lift:free', for: 5, round: [-0.15, 3.15], eye: [1.08, 0.47, 1.04] },
        { on: 'lift:end', for: 3.4, eye: [1.45, 4.18, 2.35] },
    ],
    build(k) {
        const { still, at, glass, fx, sound } = k;
        const white = '#fffdf0', navy = '#14477b', aqua = '#16c0e0', orange = '#ff772c';
        const hub = at(-0.15, 3.15);
        // Blue inlays flank the tee. Three orange chevrons point up the wet ramp.
        for (const side of [-1, 1]) {
            for (let i = 0; i < 10; i++) {
                const y = 0.17 + i * 0.16;
                still.block(i % 2 ? aqua : navy, at(side * (0.49 + y * (side > 0 ? 0.33 : 0.23)), y, 0.002),
                    [0.09, 0.003, 0.14], [0, side > 0 ? -0.32 : 0.23, 0]);
            }
            for (const y of [1.96, 2.12, 2.28]) {
                const tip = 0.32;
                still.stick(orange, at(tip, y, k.floor(tip, y, 'ramp') + 0.003),
                    at(tip + side * 0.12, y - 0.064, k.floor(tip, y - 0.064, 'ramp') + 0.003), 0.014);
            }
        }
        k.post(0, (m) => {
            m.add(new T.CylinderGeometry(0.7, 0.7, 0.1, 48), navy, [0, 0.05, 0]);
            m.add(new T.CylinderGeometry(0.66, 0.7, 0.03, 48), white, [0, 0.115, 0]);
            m.add(new T.CylinderGeometry(0.34, 0.48, 0.1, 40), aqua, [0, 0.18, 0]);
        });
        k.post(1, (m) => {
            m.add(new T.CylinderGeometry(0.31, 0.31, 1.26, 48), white, [0, 0.63, 0]);
        });
        // The concrete stem stays solid when the brim above the player clears.
        const bowl = k.part((m) => {
            m.add(new T.LatheGeometry([
                [0.31, 1.26], [0.34, 1.35], [0.49, 1.43], [0.79, 1.54],
                [0.86, 1.6], [0.86, 1.67], [0.79, 1.67], [0.79, 1.85], [0.87, 1.85], [0.87, 1.9],
            ].map(([x, y]) => new T.Vector2(x, y)), 48), white, [0, 0, 0]);
            m.add(new T.CylinderGeometry(0.35, 0.86, 0.08, 48), navy, [0, 1.94, 0]);
            m.add(new T.CylinderGeometry(0.862, 0.862, 0.027, 48), aqua, [0, 1.63, 0]);
            m.add(new T.CylinderGeometry(0.795, 0.795, 0.154, 48), navy, [0, 1.76, 0]);
            for (let i = 0; i < 24; i++) {
                const a = i * Math.PI / 12 + Math.PI / 24;
                m.block(white, [0.8 * Math.sin(a), 1.76, 0.8 * Math.cos(a)], [0.022, 0.18, 0.028], [0, a, 0]);
            }
        }, hub);
        // Allow for the width of the ball at the edge of the brim. The lift and
        // slide run above the low lane and keep their view of the lit windows.
        const fadeBowl = k.fade(bowl);
        let opacity = 1;
        k.each(({ ball, dt }) => {
            const under = ball.z < 0.1 && Math.hypot(ball.x - hub[0], ball.y + hub[2]) < 0.95;
            // Several overlapping faces of the cap and bowl share the fade.
            // Five layers at 4% give about 18% opacity together.
            opacity = T.MathUtils.damp(opacity, under ? 0.04 : 1, 15, dt);
            if (opacity > 0.999) opacity = 1;
            fadeBowl(opacity);
        });
        const panes = k.part((_m, light) => {
            for (let i = 0; i < 24; i++) {
                const a = i * Math.PI / 12;
                light.block('#ffe88b', [0.796 * Math.sin(a), 1.76, 0.796 * Math.cos(a)], [0.17, 0.11, 0.014], [0, a, 0]);
            }
        }, hub);

        // The open front and back let a hard shot skip straight between the guides.
        for (const x of [0.176, 0.452]) {
            glass.block('#d6f1ff', at(x, 2.58, 0.76), [0.009, 1.05, 0.08]);
            glass.block('#65dbfd', at(x + (x < 0.32 ? 0.026 : -0.026), 2.54, 0.77), [0.05, 1.01, 0.009]);
            still.stick(navy, at(x, 2.62, 0.22), at(x, 2.62, 1.4), 0.014);
            still.stick(white, at(x, 2.54, 0.19), at(x, 2.54, 1.27), 0.016);
            still.stick(navy, at(x, 2.54, 1.27), at(x, 2.62, 1.27), 0.01);
            still.stick(navy, at(x, 2.62, 1.38), at(0.05, 2.98, 1.38), 0.022);
        }
        const lamps = k.bulbs(Array.from({ length: 19 }, (_, i) => at(0.176, 2.526, 0.24 + i * 0.056)), { how: 'off', colours: ['#ffcc42'], size: 0.066 });
        const car = k.part((m, light) => {
            m.block(orange, [0, -0.024, 0], [0.24, 0.04, 0.16]);
            for (const x of [-0.111, 0.111]) {
                m.block(orange, [x, 0.046, -0.061], [0.017, 0.11, 0.021]);
                m.block('#ffc346', [x, 0.095, 0], [0.017, 0.018, 0.155]);
                m.block(orange, [x, 0.046, 0.066], [0.017, 0.11, 0.021]);
            }
            light.block('#fff49a', [0, -0.025, 0.081], [0.18, 0.012, 0.006]);
        }, at(0.32, 2.55));
        const weight = k.part((m) => m.block(navy, [0, 0, 0], [0.06, 0.105, 0.055]), at(0.092, 2.62));
        for (const x of [0.092, 0.201]) still.stick('#5e7381', at(x, 2.62, 0.24), at(x, 2.62, 1.35), 0.005);
        still.add(new T.CylinderGeometry(0.055, 0.055, 0.028, 16), orange, at(0.146, 2.62, 1.35), undefined, [Math.PI / 2, 0, 0]);
        k.each((n) => {
            const rise = n.on('lift'), free = n.on('lift:free');
            car.position.y = rise < 0 ? 0.21 : free < 0 ? Math.min(1.17, n.ball.z) : Math.max(0.21, 1.17 - free * 0.64);
            weight.position.y = 1.45 - car.position.y;
            lamps.how = rise >= 0 && free < 0 ? 'run' : 'off';
            panes.visible = free >= 0 && n.on('lift:end') < 0;
        });
        k.when('lift', () => {
            sound.tone(138, 0.32, 0.25, 'sine', 0, 0.42);
            sound.tone(85, 0.6, 0.26, 'triangle', 0.2, 3.1);
            sound.hiss(1.1, 0.13, 420, 1.6);
        });
        k.when('lift:free', () => {
            fx.flash(at(0.4, 2.4, 1.34), '#ffcd62', 0.45);
            fx.sparks(at(0.32, 2.55, 1.31), { n: 12, speed: 0.7 });
            sound.note(4);
            sound.hiss(3.9, 0.16, 1700, 0.6);
        });

        // Brackets follow the gutter even where the lip turns away towards the pool.
        const lift = ready(k.hole).rides[0]!;
        const first = lift.r.until! / lift.ways[0]!.len;
        for (let i = 0; i <= 6; i++) {
            const [x, z, y] = k.along('lift', first + (0.984 - first) * (i + 0.4) / 6.4).at;
            const a = Math.atan2(y - hub[2], x - hub[0]);
            // Keep the bracket and its strut clear of the vertical shaft.
            if (Math.abs(a - 0.9) < 0.34) continue;
            const root = at(-0.15 + 0.29 * Math.cos(a), 3.15 - 0.29 * Math.sin(a), z - 0.055);
            still.stick('#75b7c8', root, [x, z - 0.055, y], 0.013);
            still.stick(white, [root[0], z - 0.22, root[2]], [x, z - 0.055, y], 0.009);
            still.block(aqua, [x, z - 0.034, y], [0.092, 0.06, 0.037], [0, -a, 0]);
        }
        const stream = Array.from({ length: 205 }, (_, i) => {
            const p = k.along('lift', first + (1 - first) * i / 204).at;
            p[1] += 0.008;
            return p;
        });
        const flow = k.bulbs(stream, { colours: ['#39e4ff', '#28c6ff', '#afffff'], how: 'run', size: 0.075, period: 3.7 });
        flow.bright = 0.6;
        // A little spray follows the ball down the glass.
        let foam = -1;
        k.each((n) => {
            const free = n.on('lift:free');
            if (n.calm || free < 0 || n.on('lift:end') >= 0) { foam = -1; return; }
            if (free < foam + 0.065) return;
            foam = free;
            fx.drops(at(n.ball.x, n.ball.y, n.ball.z + 0.015), { n: 5, speed: 0.95, spread: 0.45, size: 0.014, life: 0.18 });
        });
        const ring = k.post(2, (m) => {
            m.add(new T.CylinderGeometry(0.125, 0.13, 0.075, 24), navy, [0, 0.038, 0]);
            for (let i = 0; i < 8; i++) {
                m.add(new T.TorusGeometry(0.094, 0.041, 8, 6, Math.PI / 4).rotateZ(i * Math.PI / 4).rotateX(-Math.PI / 2),
                    i % 2 ? white : '#f44132', [0, 0.104, 0]);
            }
        });
        k.each((n) => {
            const t = Math.max(n.on('bob'), n.on('float'));
            ring.rotation.x = n.calm || t < 0 ? 0 : 0.44 * Math.sin(t * 15) * Math.exp(-t * 2.8);
        });
        k.when('bob', () => sound.tone(470, 0.19, 0.16, 'sine', 0, 1.7));
        const water = ['#52d7ff', '#c4faff', '#ffffff'];
        const nozzles = Array.from({ length: 14 }, (_, i) => {
            const a = -0.5 + (Math.PI + 1) * i / 13;
            const p = at(1.465 * Math.cos(a), 6 + 1.465 * Math.sin(a), 0.21);
            still.add(new T.CylinderGeometry(0.027, 0.038, 0.029, 10), navy, p);
            return p;
        });
        const jets = nozzles.map((p) => k.part((_m, light) => {
            light.add(new T.CylinderGeometry(0.01, 0.019, 1, 7), '#71e3ff', [0, 0.5, 0]);
        }, p));
        let jet = -1;
        k.when('lift:end', () => { jet = 0; });
        k.when('wash', (e) => {
            const p = at(e.x, e.y, e.z);
            fx.ring(p, '#afffff', jet < 0 ? 0.32 : 0.69);
            fx.drops(p, { colours: water, n: jet < 0 ? 12 : 76, speed: jet < 0 ? 1 : 2.65 });
            if (jet >= 0) { sound.splash(); fx.flash(p, '#76eaff', 0.85, 0.72); }
        });
        k.each((n) => {
            const wet = n.on('wash');
            if (n.since < 0 || n.on('lift:end') < 0) jet = -1;
            const splash = wet >= 0 && jet >= 0;
            jets.forEach((g, i) => {
                const phase = (wet - i * 0.079) / 0.64;
                g.visible = splash && phase > 0 && phase < 1;
                if (g.visible) g.scale.y = Math.sin(phase * Math.PI) * (n.calm ? 0.24 : 0.54);
            });
            if (!splash) return;
            while (jet < nozzles.length && wet >= jet * 0.079) {
                fx.drops(nozzles[jet]!, { n: 22, colours: water, spread: 0.07, life: 0.72, size: 0.038, speed: 3.65 });
                if (jet % 3 === 0) sound.tone(360 + 40 * jet, 0.21, 0.08, 'sine', 0, 1.3);
                jet++;
            }
        });
    },
});
