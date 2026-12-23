import { clockOn, into } from '../sim.ts';
import { look } from '../look.ts';

export default look({
    colours: { felt: '#24608b', wall: '#11254b', top: '#efb64f', flag: '#ff5042', sign: '#0a2852', accent: '#ffce55', sky: '#605688' },
    decks: { green: { felt: '#138577' } },
    rides: { loop: { as: 'pipe' }, blue: { as: 'pipe', colour: '#20dfff' }, red: { as: 'pipe', colour: '#ff526e' }, blueDark: { as: 'none' }, redDark: { as: 'none' } },
    build(k) {
        for (const r of k.hole.rides!) {
            if (!r.clock) continue;
            const [x, y] = r.mouth, clock = r.clock;
            const lamp = k.part((_, glow) => {
                for (const side of [-1, 1]) glow.stick('#ffff94', [0, 0, 0], [side * 0.14, 0.15, 0], 0.035);
            }, k.at(x, y, k.floor(x, y) + 0.36));
            k.each(({ t, calm }) => {
                const left = clock.on - into(clock, t);
                lamp.visible = clockOn(clock, t) && (calm || left > 0.65 || Math.floor(left * 10) % 2 === 0);
            });
        }
    },
    cuts: [{ on: 'blue', for: 1.8, follow: true, eye: [0, -1.5, 1.3] }],
});
