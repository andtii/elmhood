import * as T from 'three';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#2f8a6c', wall: '#7a4a2b', top: '#f2c98a', flag: '#ff5a4a', sign: '#1d4f5e', accent: '#ff8a3c' },
    rides: { lift: { as: 'none' }, loop: { as: 'track', colour: '#ff5aa5', colour2: '#ffd76a' } },
    decks: { top: { felt: '#2f9fc0', wall: '#2b5a78' } },
    slow: [{ on: 'fly', for: 0.5, rate: 0.35 }],
    cuts: [{ on: 'loop', for: 1.6, eye: [0.9, 3.2, 0.6] }, { on: 'fly', for: 0.7, eye: [1.7, 2.3, 0.5] }],
    build(k) {
        // a pane of glass behind the cup
        k.glass.block('#d6f1ff', k.at(0.65, 6.62, 0.75), [1.5, 0.4, 0.015]);
        // a truck going back and forth on a track of its own beside the lane
        const line = k.track([[-1.7, 0.6, 0.1], [-1.8, 2, 0.1], [-1.7, 3.2, 0.3], [-1.9, 4.6, 0.1]], { gauge: 0.12, colour: '#8b98a5', colour2: '#6b4a2e' });
        const truck = k.part((m) => m.block('#ffd76a', [0, 0.07, 0], [0.16, 0.08, 0.24]));
        k.each((n) => { const { at, way } = line((1 - Math.cos((n.t * 2 * Math.PI) / 9)) / 2); truck.position.set(...at); truck.lookAt(at[0] + way[0], at[1] + way[1], at[2] + way[2]); });
        // the red post lights up and calls the bridge down
        const red = k.post(0, (m, glow) => { m.add(new T.CylinderGeometry(0.06, 0.07, 0.16, 20), '#d2392e', [0, 0.08, 0]); glow.oval('#ffd0a0', [0, 0.19, 0], [0.05, 0.05, 0.05], undefined, 1); });
        k.when('red', () => { k.fx.flash(k.at(-0.3, 1.2, 0.2), '#ff6a4a'); k.fx.sparks(k.at(-0.3, 1.2, 0.2)); k.sound.bell(); });
        const bridge = k.deck('bridge');
        k.each((n) => {
            red.scale.y = 1 - 0.4 * n.ease('red', 0.1);
            // it lies there from 0.6 s on, as the ball has it
            const down = n.ease('red', 0.6, 0.4);
            bridge.position.y = 1.2 * (1 - down) ** 2; bridge.visible = down > 0;
        });
        k.when('land', (e) => k.fx.puff(k.at(e.x, e.y, e.z)));
        // the lift: a floor under the ball between two poles
        for (const x of [0.86, 1.14]) k.still.stick('#c9d4d8', k.at(x, 4.98, -0.1), k.at(x, 4.98, 0.75), 0.012);
        const cage = k.part((m) => m.add(new T.CylinderGeometry(0.11, 0.11, 0.015, 24), '#ffc66b', [0, -0.006, 0]), k.at(1, 4.9));
        k.each((n) => { const s = n.on('lift'), up = s >= 0 && n.on('lift:end') < 0 && n.since >= 0; cage.position.y = up && n.ball.y < 4.92 ? n.ball.z : Math.max(0, cage.position.y - n.dt * 0.6); });
        k.when('pad', (e) => k.fx.ring(k.at(e.x, e.y, 0.02), '#8affd0', 0.4));
        k.glow.add(new T.CylinderGeometry(0.12, 0.12, 0.01, 24), '#5ae0b0', k.at(-1.1, 6.2, 0.006));
        k.pool(...k.hole.cup, 0.7, '#ffd98a', 'top');
        const edge = k.bulbs(k.row([[-0.1, 5.4], [1.4, 5.4]], 0.12, 0.01, 'top'), { how: 'run', colours: ['#ffb85a', '#ff7aa8'] });
        k.when('cup', (e) => { edge.how = 'blink'; k.fx.crumbs(k.at(e.x, e.y, e.z + 0.05), { colours: ['#ffffff', '#ffe08a', '#ff9ac4'], n: 60, speed: 2.4 }); k.fx.shake(0.4); });
        k.mover(0, (m, _g, mv) => { m.block('#3a6ad0', [0, 0.09, 0], [2 * mv.len, 0.1, 2 * mv.r]); m.add(new T.CylinderGeometry(0.035, 0.035, 0.35, 12), '#ffd76a', [0, 0.175, 0]); });
    },
});
