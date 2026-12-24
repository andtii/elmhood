import { onJetty, type Jetty } from './jetty.ts';

/** Things to spot just beyond the last stretch of each bathing jetty. */
export function findsBy(j: Jetty) {
    return (['stone', 'paddle', 'boat'] as const).map((kind, i) => {
        const [x, z] = onJetty(j, j.len + 2.5 * (i + 1), i === 1 ? 3 : -2);
        return { kind, x, z, yaw: j.yaw + (i === 1 ? 0.7 : -1.2) };
    });
}
