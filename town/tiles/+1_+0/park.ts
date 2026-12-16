// The little park between Norra Parkgatan and Kommunhuset, where the paths cross: benches and bins
// along the paths, flowers where they meet, a picnic table on the lawn.
import { Color } from 'three';
import { bed, bench, litterBin, picnicTable, shrubs, type Yard } from '@elmhood/town-kit';

export function park(b: Yard) {
    // benches, the back to the trees, about a metre and a half off the path
    for (const [x, z, a] of [
        [276.5, -47.6, 0.02], [302.6, -51.6, 3.6], [319.3, -38.2, 3.65], [304.6, -20.4, -1.4], [311.4, -5.2, -0.25], [323.5, -23.6, 3.9],
    ] as const) bench(b, x, z, a, 1.8);
    for (const [x, z, a] of [[278.2, -47.8, 0], [317.5, -39.4, 0.5], [304.9, -22.1, 1.4], [354.2, -11.4, 0.3]] as const) litterBin(b, x, z, a);
    bed(b, 326.2, -13.8, 0.75, 3.4, 1.3);
    bed(b, 295.4, -31.8, 1.1, 3, 1.2);
    picnicTable(b, 316.2, -14.2, 0.4);
    picnicTable(b, 297.6, -55.4, 0.5);
    shrubs(b, [263.5, -55.4], [266.4, -59.6], 4, 0.6, new Color('#c9537d'));
}
