import * as T from 'three';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#b9e2dd', top: '#ffffff', wall: '#174d86', accent: '#fd7c22', sign: '#123959', flag: '#ef3c56' },
    decks: { pool: { felt: '#109ec2', top: '#ffffff', wall: '#174d86' } },
    rides: { lift: { as: 'slide', legs: false } },
    slow: [{ on: 'lift:end', for: 0.48, rate: 0.62 }],
    cuts: [
        { on: 'lift', for: 1.5, follow: true, eye: [0.42, -1.32, 0.28] },
        { on: 'lift:free', for: 5, round: [-0.15, 3.15], eye: [1.32, 0.65, 0.49] },
        { on: 'lift:end', for: 3.4, eye: [1.3, 4.12, 1.68] },
    ],
    build(k) {
        const { still, at, glass, fx, sound } = k;
        const white = '#fffdf0', navy = '#14477b', aqua = '#16c0e0', orange = '#ff772c';
        const hub = at(-0.15, 3.15);
        k.post(0, (m) => {
            m.add(new T.CylinderGeometry(0.7, 0.7, 0.1, 48), navy, [0, 0.05, 0]);
            m.add(new T.CylinderGeometry(0.66, 0.7, 0.03, 48), white, [0, 0.115, 0]);
            m.add(new T.CylinderGeometry(0.34, 0.48, 0.1, 40), aqua, [0, 0.18, 0]);
        });
        k.post(1, (m) => {
            // Cast concrete stem, flared bowl, the walk around its windows and a shallow blue cap.
            m.add(new T.LatheGeometry([
                [0.31, 0], [0.31, 1.26], [0.34, 1.35], [0.49, 1.43], [0.79, 1.54],
                [0.86, 1.6], [0.86, 1.67], [0.79, 1.67], [0.79, 1.85], [0.87, 1.85], [0.87, 1.9],
            ].map(([x, y]) => new T.Vector2(x, y)), 48), white, [0, 0, 0]);
            m.add(new T.CylinderGeometry(0.35, 0.86, 0.08, 48), navy, [0, 1.94, 0]);
            m.add(new T.CylinderGeometry(0.862, 0.862, 0.027, 48), aqua, [0, 1.63, 0]);
            m.add(new T.CylinderGeometry(0.795, 0.795, 0.154, 48), navy, [0, 1.76, 0]);
        });
        const panes = k.part((_m, light) => {
            for (let i = 0; i < 24; i++) {
                const a = i * Math.PI / 12;
                light.block('#ffe88b', [0.796 * Math.sin(a), 1.76, 0.796 * Math.cos(a)], [0.17, 0.11, 0.014], [0, a, 0]);
                still.block(white, at(-0.15 + 0.8 * Math.sin(a + Math.PI / 24), 3.15 - 0.8 * Math.cos(a + Math.PI / 24), 1.76), [0.022, 0.18, 0.028], [0, a + Math.PI / 24, 0]);
            }
        }, hub);

        // The open front and back let a hard shot skip straight between the guides.
        for (const x of [0.156, 0.484]) {
            glass.block('#d6f1ff', at(x, 2.54, 0.76), [0.009, 0.17, 1.05]);
            still.stick(navy, at(x, 2.62, 0.22), at(x, 2.62, 1.4), 0.014);
            still.stick(white, at(x, 2.46, 0.19), at(x, 2.46, 1.27), 0.01);
            still.stick(navy, at(x, 2.46, 1.27), at(x, 2.62, 1.27), 0.01);
            still.stick(navy, at(x, 2.62, 1.38), at(0.05, 2.98, 1.38), 0.022);
        }
        const lamps = k.bulbs(Array.from({ length: 19 }, (_, i) => at(0.156, 2.446, 0.24 + i * 0.056)), { how: 'off', colours: ['#ffcc42'], size: 0.066 });
        const car = k.part((m, light) => {
            m.block(orange, [0, -0.024, 0], [0.307, 0.04, 0.16]);
            light.block('#fff49a', [0, -0.025, 0.081], [0.27, 0.012, 0.006]);
        }, at(0.32, 2.55));
        const weight = k.part((m) => m.block(navy, [0, 0, 0], [0.06, 0.105, 0.055]), at(0.092, 2.62));
        for (const x of [0.092, 0.171]) still.stick('#5e7381', at(x, 2.62, 0.24), at(x, 2.62, 1.35), 0.005);
        still.add(new T.CylinderGeometry(0.045, 0.045, 0.028, 16), orange, at(0.132, 2.62, 1.35), undefined, [Math.PI / 2, 0, 0]);
        k.each((n) => {
            const rise = n.on('lift'), free = n.on('lift:free');
            car.position.y = rise < 0 ? 0.21 : free < 0 ? Math.min(1.19, n.ball.z) : Math.max(0.21, 1.19 - free * 0.64);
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
        const first = k.carried('lift', 1.27);
        for (let i = 0; i <= 12; i++) {
            const [x, z, y] = k.along('lift', first + (0.984 - first) * (i + 0.4) / 12.4).at;
            const a = Math.atan2(y - hub[2], x - hub[0]);
            const root = at(-0.15 + 0.29 * Math.cos(a), 3.15 - 0.29 * Math.sin(a), z - 0.055);
            still.stick(navy, root, [x, z - 0.055, y], 0.017);
            still.stick(white, [root[0], z - 0.22, root[2]], [x, z - 0.055, y], 0.014);
            still.block(aqua, [x, z - 0.034, y], [0.14, 0.06, 0.042], [0, -a, 0]);
        }
        const stream = Array.from({ length: 205 }, (_, i) => {
            const p = k.along('lift', first + (1 - first) * i / 204).at;
            p[1] += 0.008;
            return p;
        });
        k.bulbs(stream, { colours: ['#39e4ff', '#28c6ff', '#afffff'], how: 'run', size: 0.09, period: 3.7 });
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
        let jet = -1;
        k.when('lift:end', () => { jet = 0; });
        k.when('wash', (e) => {
            const p = at(e.x, e.y, e.z);
            fx.ring(p, '#afffff', 0.42);
            fx.drops(p, { colours: water, n: jet < 0 ? 12 : 62, speed: jet < 0 ? 1 : 2.2 });
            if (jet >= 0) { sound.splash(); fx.flash(p, '#76eaff', 0.6); }
        });
        k.each((n) => {
            const wet = n.on('wash');
            if (n.since < 0) jet = -1;
            if (wet < 0 || jet < 0 || n.on('lift:end') < 0) return;
            while (jet < nozzles.length && wet >= jet * 0.079) {
                fx.drops(nozzles[jet]!, { n: 22, colours: water, spread: 0.07, life: 0.72, size: 0.038, speed: 3.65 });
                if (jet % 3 === 0) sound.tone(360 + 40 * jet, 0.21, 0.08, 'sine', 0, 1.3);
                jet++;
            }
        });
    },
});
