import { CylinderGeometry, MathUtils } from 'three';
import { Model } from '../../world/model.ts';
import { look } from '../look.ts';

const ink = '#152144', lemon = '#ffe33d', orange = '#ff5327', ice = '#60ffe2', white = '#fff5db';

// A toy board, long axis Z. Its origin is the centre of the grip tape.
function board(m: Model, paint: string) {
    m.block(paint, [0, -0.016, 0], [0.191, 0.023, 0.28]);
    m.block(ice, [0, -0.003, 0], [0.186, 0.006, 0.273]);
    for (const end of [-1, 1]) {
        m.block(paint, [0, -0.006, end * 0.153], [0.184, 0.017, 0.052], [-end * 0.39, 0, 0]);
        m.block(ink, [0, 0.001, end * 0.104], [0.184, 0.003, 0.014]);
        m.block(ink, [0, -0.034, end * 0.093], [0.15, 0.02, 0.024]);
        for (const side of [-1, 1]) {
            m.add(new CylinderGeometry(0.028, 0.028, 0.034, 10), lemon, [side * 0.094, -0.032, end * 0.093], undefined, [0, 0, Math.PI / 2]);
        }
    }
}

function skater(m: Model, shirt: string, skin: string) {
    const cap = shirt === lemon ? '#bc3363' : lemon;
    for (const s of [-1, 1]) {
        m.block(white, [s * 0.048, 0.014, 0.01], [0.057, 0.028, 0.094]);
        m.stick(ink, [s * 0.048, 0.024, 0], [s * 0.031, 0.118, 0], 0.029);
        m.block(ink, [s * 0.029, 0.261, 0.069], [0.015, 0.025, 0.013]);
    }
    m.block(shirt, [0, 0.191, 0], [0.127, 0.114, 0.099]);
    if (shirt === orange) m.block(ink, [0, 0.13, 0.051], [0.087, 0.045, 0.006]);
    if (shirt === ice) for (const x of [-0.04, 0.04]) m.block('#3258ad', [x, 0.15, 0.052], [0.022, 0.112, 0.006]);
    m.oval(skin, [0, 0.26, 0], [0.085, 0.08, 0.081], undefined, 1);
    if (shirt === ice) {
        for (const x of [-0.063, 0, 0.063]) m.oval('#301a2e', [x, 0.322 - Math.abs(x) * 0.35, -0.01], [0.046, 0.049, 0.079]);
        return;
    }
    if (shirt === lemon) {
        m.oval('#653329', [0, 0.246, -0.088], [0.067, 0.098, 0.056]);
        m.oval('#653329', [0, 0.28, -0.133], [0.039, 0.045, 0.063]);
    }
    m.oval(cap, [0, 0.302, -0.008], [0.095, 0.063, 0.097]);
    if (shirt === orange) m.block(cap, [0, 0.29, 0.062], [0.155, 0.014, 0.102]);
}

export default look({
    colours: { felt: '#86a4ad', wall: ink, top: ice, flag: orange, sign: '#13344a', accent: lemon, sky: '#6354a0' },
    decks: { jump: { felt: orange, top: lemon }, bowl: { sand: '#48617b' }, wood: { sand: '#2f6fd0', felt: '#d89750', top: orange }, bank: { felt: '#3698bc' } },
    rides: { board: { as: 'none' } },
    slow: [{ on: 'launch', after: 0.03, for: 0.37, rate: 0.26 }],
    cuts: [
        { on: 'launch', eye: [1.62, -1.05, 0.57], follow: true, for: 0.62 },
        { on: 'board', eye: [0.89, -0.6, 0.55], follow: true, for: 0.53 },
        { on: 'board', after: 0.53, eye: [-1.17, 4.53, 1.62], at: [-0.1, 6.06, 0.53], for: 2.55 },
    ],
    build(k) {
        const { still, at, glow } = k;
        // Wide lightning bolts painted on the front of the landing.
        still.block('#393192', at(-0.64, 4.296, 0.39), [2.22, 0.39, 0.009]);
        for (let i = 0; i < 10; i++) {
            const x = -1.62 + 0.217 * i;
            still.block([ice, orange, lemon][i % 3]!, at(x, 4.287, 0.39), [0.125, 0.016, 0.36], [Math.PI / 2, 0.43, 0]);
        }
        glow.block(ice, at(-0.64, 4.282, 0.574), [2.23, 0.024, 0.021]);
        k.pool(-0.8, 3.48, 0.71, '#ffe5bc', 'bowl').material.opacity = 0.27;
        k.pool(...k.hole.cup, 0.53, lemon, 'wood');
        // Chunky V marks laid to the pitch of each ramp.
        for (const side of [-1, 1]) {
            for (const y of [2.05, 2.26, 2.47]) {
                glow.block(white, at(-0.8 + side * 0.127, y, k.floor(-0.8, y, 'jump') + 0.006),
                    [0.3, 0.006, 0.076], [Math.atan(0.6), -side * 0.49, 0]);
            }
            for (const y of [4.23, 4.64, 5.05]) {
                still.block(lemon, at(1.16 + side * 0.124, y, k.floor(1.16, y, 'bank') + 0.006),
                    [0.3, 0.006, 0.072], [Math.atan(0.5 / 1.94), -side * 0.53, 0]);
            }
            for (const y of [1.08, 1.33, 1.58]) {
                still.block(white, at(-0.8 + (y - 0.45) * 0.73 + side * 0.086, y - side * 0.063, 0.125),
                    [0.25, 0.004, 0.048], [0, -0.63 - side * 0.53, 0]);
            }
        }

        // Grandstand across the gap, on the outside of the bowl.
        still.block(ink, at(-2.16, 3.61, 0.22), [0.34, 0.78, 1.84]);
        still.block(orange, at(-2.16, 3.61, 0.63), [0.36, 0.04, 1.85]);
        for (let i = 0; i < 6; i++) {
            const y = 2.89 + i * 0.285;
            still.block(i % 2 ? orange : ice, at(-1.986, y, 0.4), [0.009, 0.28, 0.16], [i % 2 ? -0.42 : 0.42, 0, 0]);
        }
        for (let i = 0; i < 12; i++) still.block(i % 2 ? lemon : orange, at(-1.3 + i * 0.23, 7.374, 0.56), [0.145, 0.067, 0.012], [0, 0, 0.33]);
        const hands = [orange, ice, lemon].map((shirt, i) => {
            const y = 3.02 + i * 0.58, skin = ['#ffc391', '#995543', '#d98e5d'][i]!;
            const kid = k.part((m) => skater(m, shirt, skin), at(-2.16, y, 0.65));
            kid.rotation.y = Math.PI / 2;
            kid.scale.setScalar(1.5);
            const arms = k.part((m) => {
                for (const s of [-1, 1]) {
                    m.stick(shirt, [s * 0.055, 0, 0], [s * 0.107, 0, 0.048], 0.026);
                    m.stick(skin, [s * 0.107, 0, 0.048], [s * 0.128, 0, 0.117], 0.019);
                    m.oval(skin, [s * 0.128, 0, 0.12], [0.03, 0.03, 0.03]);
                }
            });
            kid.add(arms);
            arms.position.y = 0.18;
            return arms;
        });
        k.mover(0, (m) => {
            m.block(orange, [0, 0.032, 0], [0.33, 0.036, 0.132]);
            for (const s of [-1, 1]) {
                m.block(ink, [s * 0.1, 0.013, 0], [0.035, 0.026, 0.14]);
                m.stick('#9939be', [s * 0.051, 0.177, 0], [s * 0.142, 0.149, 0], 0.022);
            }
            const rider = new Model();
            skater(rider, '#9939be', '#cd8455');
            for (const g of rider.parts) m.parts.push(g.translate(0, 0.05, 0));
        });

        const lamps = [];
        for (const x of [-1.56, 1.68]) {
            still.stick(ink, at(x, 7.57, -0.17), at(x, 7.57, 1.74), 0.038);
            still.block(ink, at(x, 7.57, 1.73), [0.6, 0.33, 0.092]);
            for (let j = 0; j < 8; j++) lamps.push(at(x + (j % 4 - 1.5) * 0.14, 7.51, 1.66 + Math.floor(j / 4) * 0.14));
        }
        const lights = k.bulbs(lamps, { colours: [white, lemon], size: 0.17, period: 0.22 });
        k.sign(-0.59, 7.55, 0.55, 1.8, 0.49, 'LUFTSPRÅNG', { bg: ink, fg: lemon });
        for (const x of [-1.31, 0.13]) still.block(ink, at(x, 7.56, 0.18), [0.056, 0.74, 0.056]);

        const deck = k.part((m) => board(m, orange));
        let tick = -1;
        k.each((n) => {
            const t = n.on('launch'), riding = n.on('board'), end = n.on('board:end');
            hands.forEach((g, i) => {
                const delay = t - i * 0.105;
                g.rotation.x = 0.93 - 2.2 * MathUtils.smoothstep(delay, 0, 0.12) * (1 - MathUtils.smoothstep(delay, 0.8, 1.3));
            });
            lights.how = !n.calm && t >= 0 && t < 1 ? 'blink' : 'on';
            const s = k.carried('board', riding), { at: p, way } = k.along('board', Math.min(0.79, s));
            deck.position.set(...p);
            deck.rotation.y = Math.atan2(way[0], way[2]);
            deck.rotation.x = 0;
            if (riding < 0) {
                const y = 4.92 - 0.052 * Math.sin(Math.PI * MathUtils.smoothstep(t, 0.16, 0.47));
                deck.position.set(-0.8, k.floor(-0.8, y, 'wood') + 0.06, -y);
                deck.rotation.x = -Math.atan(0.125);
            } else {
                deck.position.y = k.floor(p[0], -p[2], 'wood') + 0.06;
                deck.rotation.x = -Math.atan(0.125) * (1 - MathUtils.smoothstep(s, 0, 0.13));
            }
            const beat = Math.floor(s * 14);
            if (riding >= 0 && end < 0 && beat !== tick) {
                k.sound.hiss(0.044, 0.1, 1400, 1.8);
                k.sound.tone(138 + 24 * (beat % 2), 0.035, 0.081, 'triangle');
            }
            tick = beat;
        });
        k.when('launch', (e) => {
            const p = at(e.x, e.y, e.z);
            k.fx.flash(p, orange);
            k.fx.sparks(p, { colours: [orange, lemon], n: 32, speed: 1.6 });
        });
        k.when('board', (e) => {
            k.fx.ring(at(e.x, e.y, e.z + 0.02), ice, 0.36);
            k.sound.tone(470, 0.14, 0.18, 'triangle', 0, 2);
        });
        k.when('wall', (e) => { if (e.id === 'bank' || e.id === 'jump') k.sound.tone(1130, 0.45, 0.13, 'sine'); });
        k.when('bend', (e) => k.fx.ring(at(e.x, e.y, e.z + 0.01), ice, 0.2));
    },
});
