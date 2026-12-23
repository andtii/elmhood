import * as T from 'three';
import { clockOn, into, ready } from '../sim.ts';
import { look, type Cut, type Kit, type Now } from '../look.ts';
import { gates } from './h09.ts';

const brass = '#ffc05c', navy = '#102547', copper = '#ba6131', cream = '#fff4bd';
const blue = '#32e2ff', red = '#ff5369', lime = '#a1f150';
const paints = [red, lime, brass, blue];
const win = (n: Now) => gates.findIndex(({ id }) => n.on(id) >= 0);
const jets = ['blue', 'red', 'blueDark', 'redDark'];

export default look({
    teeLift: [2.4, 0.3],
    colours: { felt: '#235592', wall: navy, top: brass, flag: '#ff5042', sign: navy, accent: brass, sky: '#605688' },
    decks: { green: { felt: '#138577' } },
    rides: { loop: { as: 'pipe', colour: lime }, blue: { as: 'pipe', colour: blue }, red: { as: 'pipe', colour: red }, blueDark: { as: 'none' }, redDark: { as: 'none' } },
    cuts: [
        { on: 'loop', for: 4.5, follow: true, eye: [0.42, -1.05, 1.55] },
        { on: 'loop', after: 3.9, for: 2, follow: true, eye: [0.24, -0.5, 1.72] },
        ...jets.flatMap((on): Cut[] => [
            { on, for: 1.55, follow: true, eye: [0, -0.78, 1.54] },
            { on, after: 1.5, for: 4.6, eye: [1.1, 4.22, 4.7], at: [1.1, 4.6, 0.44] },
        ]),
        ...gates.map(({ id: on }): Cut => ({ on, for: 3.8, follow: true, eye: [0, -0.85, 2.35] })),
    ],
    slow: gates.map(({ id: on }) => ({ on, after: -0.25, for: 0.46, rate: 0.54 })),
    build(k) {
        const { still: m, at } = k;
        const bands: ReturnType<Kit['at']>[] = [];
        const deck = k.floor(...k.hole.tee);
        for (const [x, y] of [[-1.42, 2.1], [-0.38, 2], [0.36, 2.05], [1.37, 1.93], [-0.95, 0.36], [-0.12, 0.36]] as const) {
            m.stick(navy, at(x, y, -0.1), at(x, y, deck - 0.05), 0.091);
            for (const h of [0, deck - 0.24]) m.stick(brass, at(x, y, h), at(x, y, h + 0.08), 0.114);
        }
        for (const { r, ways } of ready(k.hole).rides) {
            k.when(r.id, () => {
                k.sound.hiss(0.68, 0.32, 1500, 1.2);
                k.sound.tone(165, 0.51, 0.14, 'triangle', 0, 3.2);
            });
            if (r.id.endsWith('Dark')) continue;
            const [x, y] = r.mouth, clock = r.clock, colour = !clock ? lime : r.id === 'red' ? red : blue;
            const wide = !clock, w = wide ? 0.48 : 0.164, h = wide ? 0.283 : 0.144;
            // Each bell mouth has a brass lip and a coloured lining.
            for (const [dy, tube, c] of [[0, 0.028, brass], [0.05, 0.021, colour], [0.085, 0.017, copper]] as const) {
                m.add(new T.TorusGeometry(h, tube, 5, 18, Math.PI * 1.64).rotateZ(Math.PI * 0.68), c, at(x, y + dy, deck + 0.04), [w / h, 1, 1]);
            }
            // Coloured marks lead to the three intakes, even when the lamps are dark.
            const [tx, ty] = k.hole.tee;
            const aim = Math.atan2(x - tx, y - ty);
            for (const d of [0.34, 0.52, 0.7]) {
                const px = x - Math.sin(aim) * d, py = y - Math.cos(aim) * d;
                for (const s of [-1, 1]) {
                    const a = aim + s * 0.9;
                    m.stick(colour, at(px, py, deck + 0.003), at(px - 0.11 * Math.sin(a), py - 0.11 * Math.cos(a), deck + 0.003), 0.012);
                }
            }
            const shape = wide ? 16 : r.id === 'red' ? 4 : 3;
            const side = wide ? -0.63 : r.id === 'red' ? 0.24 : -0.24;
            const centre = at(x + side, y, deck + 0.33);
            m.stick(brass, at(x + side, y, -0.1), centre, 0.034);
            m.add(new T.CylinderGeometry(0.19, 0.18, 0.07, shape), brass, centre, undefined, [Math.PI / 2, 0, 0]);
            m.add(new T.CylinderGeometry(0.158, 0.158, 0.016, shape), navy, [centre[0], centre[1], centre[2] + 0.037], undefined, [Math.PI / 2, 0, 0]);
            const lamp = k.part((_, glow) => glow.add(new T.CylinderGeometry(0.13, 0.13, 0.025, shape), colour, [0, 0, 0.05], undefined, [Math.PI / 2, 0, 0]), centre);
            const halo = k.bulbs([[x + side, deck + 0.33, -y + 0.058]], { colours: [colour], size: 0.45 });
            const end = k.along(r.id, 1).at;
            const tip = clock && k.part((p) => {
                p.add(new T.TorusGeometry(0.09, 0.018, 5, 16), brass, [0, 0, -0.034]);
                p.block(colour, [0, -0.103, -0.064], [0.05, 0.034, 0.16]);
            }, [end[0], end[1] + 0.035, end[2]]);
            const count = Math.round(ways[0]!.len / 0.45);
            const rings = Array.from({ length: count + 1 }, (_, j) => {
                const f = j / count, p = k.along(r.id, f).at;
                const spot = at(p[0], -p[2], p[1] + 0.095);
                bands.push(spot);
                return k.bulbs([spot], { colours: [brass], size: 0.17 });
            });
            k.each((n) => {
                const lit = clockOn(clock, n.t);
                const left = clock ? clock.on - into(clock, n.t) : 1;
                lamp.visible = lit && (n.calm || left > 0.48 || Math.floor(left * 12) % 2 === 0);
                halo.bright = lamp.visible ? 0.92 : 0.04;
                const since = n.on(r.id), dark = n.on(r.id + 'Dark');
                if (tip) {
                    const open = since >= 0 || (dark < 0 && lit);
                    tip.rotation.y = (open === (r.id === 'blue') ? -1 : 1) * 0.73;
                }
                const gone = k.carried(r.id, Math.max(0, since, dark)) * count;
                rings.forEach((row, j) => { row.bright = Math.max(since, dark) < 0 || gone === count ? 0.07 : Math.max(0.09, 1.25 - Math.abs(gone - j)); });
            });
        }
        const colours = paints.map((colour) => k.bulbs(bands, { colours: [colour], size: 0.23 }));
        k.each((n) => {
            const gate = win(n);
            colours.forEach((row, i) => { row.bright = i === gate ? Math.max(0, 1 - n.on(gates[i]!.id) / 1.35) : 0; });
        });
        board(k);
    },
});

function board(k: Kit) {
    const { still: m, at } = k;
    const pegs = ready(k.hole).pegs;
    const lamps = pegs.map(({ x, y, hi, r }) => {
        m.stick(navy, at(x, y, hi - 0.034), at(x, y, hi - 0.018), r + 0.002);
        const pos = at(x, y, hi + 0.009);
        m.oval(cream, pos, [r * 0.8, 0.014, r * 0.8]);
        return k.bulbs([pos], { colours: [y < 4.5 ? blue : brass], size: 0.26 });
    });
    const instrument = machine(k);
    let last = -1, age = 1;
    k.when('note', (e) => {
        last = e.i;
        // A falling bass line under the kit's bell notes.
        const row = Math.round((pegs[e.i]!.y - 3.75) / 0.35);
        k.sound.tone([392, 330, 294, 247, 196][row] ?? 165, 0.26, 0.11, 'sine');
        age = 0;
        const pos = at(e.x, e.y, e.z + 0.09);
        k.fx.sparks(pos, { n: 7, colours: [cream, blue], size: 0.019, speed: 0.56, life: 0.26 });
        k.fx.flash(pos, brass, 0.28, 0.18);
    });
    k.each((n) => {
        age += n.dt;
        instrument(n, age);
        lamps.forEach((l, i) => { l.bright = i === last ? Math.max(0.14, 1.3 - age * 3) : 0.14; });
    });
    gates.forEach(({ id, x }, i) => {
        const colour = paints[i]!, pos = at(x, 5.62, 0.29);
        for (const side of [-1, 1]) m.stick(copper, at(x + side * 0.258, 5.62), at(x + side * 0.258, 5.62, 0.47), 0.018);
        const key = k.part((p) => {
            for (const side of [-1, 1]) p.block(navy, [side * 0.197, 0, 0], [0.12, 0.094, 0.055]);
            for (const side of [-1, 1]) p.block(colour, [side * 0.197, 0.018, 0.01], [0.105, 0.072, 0.056]);
        }, pos);
        const light = k.bulbs([-1, 1].map((s) => at(x + s * 0.197, 5.62, 0.47)), { colours: [colour], size: 0.42 });
        k.each((n) => {
            const up = n.ease(id, 0.15);
            key.position.y = pos[1] + 0.14 * up;
            light.bright = win(n) === i ? 1 : 0.18;
        });
        k.when(id, () => {
            k.fx.flash(pos, colour, 0.85);
            k.fx.sparks(pos, { n: 24, colours: [colour, cream], speed: 1.4, life: 0.58 });
            const pitch = [196, 392, 330, 247][i]!;
            k.sound.tone(pitch, 0.23, 0.15, 'sawtooth', 0, 0.77);
            k.sound.tone(pitch * 1.5, 0.36, 0.2, 'triangle', 0.16, i === 1 ? 1.34 : 0.66);
        });
    });
}

// The dial and its two driving wheels sit in the space inside the glass spiral.
function machine(k: Kit) {
    const { still: m, at } = k;
    const x = -1.3, y = 4.12;
    m.stick(navy, at(x, y, -0.1), at(x, y, 0.775), 0.27);
    for (const h of [0.06, 0.17, 0.74]) m.stick(copper, at(x, y, h), at(x, y, h + 0.05), 0.296);
    m.stick(navy, at(x, y, 0.77), at(x, y, 0.98), 0.085);
    const dial = at(x, y, 1.05);
    const tilt = -0.61;
    const panel = k.part((p) => {
        p.add(new T.TorusGeometry(0.328, 0.042, 6, 32), brass, [0, 0, 0]);
        p.add(new T.CylinderGeometry(0.32, 0.32, 0.075, 32), cream, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
        for (let j = -5; j <= 5; j++) {
            const a = j * 0.4;
            p.block(j < -2 ? red : navy, [-Math.sin(a) * 0.25, Math.cos(a) * 0.25, 0.042], [0.019, j % 2 ? 0.043 : 0.079, 0.01], [0, 0, a]);
        }
    }, dial);
    panel.rotation.x = tilt;
    const hand = k.part((p) => {
        p.block('#ee3721', [0, 0.095, 0.056], [0.026, 0.31, 0.022]);
        p.oval(navy, [0, 0, 0.062], [0.047, 0.047, 0.028]);
    }, dial);
    hand.rotation.x = tilt;
    const gears = [-1, 1].map((s) => {
        const hub = at(-0.25, 4.38 + s * 0.177, 0.68);
        m.stick(navy, [hub[0], -0.1, hub[2]], hub, 0.078);
        return k.part((p) => {
            p.add(new T.TorusGeometry(0.145, 0.027, 5, 20), brass, [0, 0, 0], undefined, [Math.PI / 2, 0, 0]);
            for (let j = 0; j < 10; j++) {
                const a = j * Math.PI / 5;
                p.block(copper, [0.17 * Math.cos(a), 0, -0.17 * Math.sin(a)], [0.05, 0.048, 0.05], [0, a, 0]);
                if (!(j % 2)) p.block(brass, [0, 0, 0], [0.29, 0.03, 0.024], [0, a, 0]);
            }
        }, hub);
    });
    const valve = at(-0.25, 3.73, 0.82);
    m.stick(copper, [-0.25, -0.1, -3.73], valve, 0.075);
    m.add(new T.TorusGeometry(0.16, 0.027, 6, 18), red, valve, undefined, [Math.PI / 2, 0, 0]);
    m.block(red, valve, [0.31, 0.037, 0.035]);
    const glove = k.part((p) => {
        p.oval(brass, [0, 0.17, 0], [0.14, 0.18, 0.069]);
        for (let j = -2; j <= 1; j++) {
            const i = j + 0.5;
            p.oval(brass, [i * 0.075, 0.348, 0], [0.037, 0.154 - i * i * 0.022, 0.041], [0, 0, -i * 0.16]);
        }
        p.oval(brass, [-0.154, 0.19, 0], [0.054, 0.115, 0.05], [0, 0, 0.82]);
    }, valve);
    return (n: Now, age: number) => {
        const t = Math.max(...jets.map((id) => n.on(id)), n.on('loop'));
        const gate = Math.max(...gates.map(({ id }) => n.on(id)));
        hand.rotation.z = 1.53 - Math.max(0, 1 - age * 1.8) * (n.calm ? 1.2 : 3.2);
        const up = Math.min(1, Math.max(0, (t - 0.57) * 2), Math.max(0, (4 - t) * 2));
        glove.scale.setScalar(0.25 + up);
        glove.rotation.z = n.calm ? 0 : up * 0.53 * Math.sin(t * 11);
        const turn = n.calm ? 0 : Math.max(0, t) + 4 * Math.max(0, gate);
        gears[0]!.rotation.y = turn;
        gears[1]!.rotation.y = Math.PI / 10 - turn;
    };
}
