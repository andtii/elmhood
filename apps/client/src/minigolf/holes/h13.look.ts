import * as T from 'three';
import { look } from '../look.ts';

export default look({
    teeLift: [0.55, 0.12],
    colours: { felt: '#79bf4f', wall: '#396633', top: '#a0d947', flag: '#ff5926', sign: '#3e5a36', accent: '#f79723', sky: '#b67f85' },
    rides: { kick: { as: 'none' }, head: { as: 'none' }, steal: { as: 'none' }, tip: { as: 'none' } },
    cuts: [{ on: 'kick', for: 4.5, follow: true, eye: [0, -1.42, 1.92] }],
    build(k) {
        for (const { mouth: [x, y, r] } of k.hole.rides!) {
            k.still.add(new T.CircleGeometry(r + 0.058, 24), '#9f632f', k.at(x, y, 0.003), undefined, [-Math.PI / 2, 0, 0]);
            k.still.add(new T.CircleGeometry(r, 24), '#312225', k.at(x, y, 0.005), undefined, [-Math.PI / 2, 0, 0]);
        }
        const line = k.hole.line;
        for (let i = 0; i < 2; i++) {
            const [x, y] = line[i]!, [a, b] = line[i + 1]!;
            k.still.block('#a0d758', k.at((x + a) / 2, (y + b) / 2, 0.004 + i * 0.002), [0.44, 0.001, Math.hypot(a - x, b - y)], [0, -Math.atan2(a - x, b - y), 0]);
        }
    },
});
