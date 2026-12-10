// Köpmangatan, Västergatan's north end and Kyrkogatan in tile -1_+0: Saikok's hedges, lawn and
// terrace, the yard behind the Happy Rice block, the garden of Kyrkogatan 4. Pieces from
// furniture.ts and garden.ts.
import { Color } from 'three';
import { bikeRack, hedge, type Build } from './furniture.ts';
import { bush, cafeTable, clothesLine, compost, picnicTable, shed, trampoline } from './garden.ts';

const DARK = new Color('#466536'), LIGHT = new Color('#57793f');
const HYDRANGEA = new Color('#d9d3c0'), SPIREA = new Color('#c0667f'), DAISY = new Color('#e6e6dc');

/** `month` 1..12: tables and washing are out in the warm half of the year. */
export function kopmangatan(b: Build, month: number, bikes: readonly Color[]) {
    const summer = month >= 5 && month <= 9, blooms = month >= 6 && month <= 9;

    // ---- Saikok: hedges along both streets, the lawn's shrubs, the terrace by the veranda --------
    hedge(b, [[-94, -203.1], [-71.5, -197], [-61, -194.9]], 0.9, 0.95, DARK, LIGHT);
    hedge(b, [[-92.5, -213.6], [-84.6, -217], [-74, -219.9]], 0.9, 0.95, DARK, LIGHT);
    for (const [i, [x, z]] of ([[-88, -207.2], [-84.8, -211.4], [-76.6, -202.6], [-73.6, -201.4], [-66, -198.9], [-60.5, -197.7]] as const).entries()) bush(b, x, z, 0.55 + (i % 3) * 0.15, blooms && i % 2 ? DAISY : undefined);
    if (summer) {
        picnicTable(b, -72.6, -205.2, 1.81);
        picnicTable(b, -72, -208.6, 1.81);
        cafeTable(b, -75.6, -206, 0.5);
        cafeTable(b, -75, -209.6, 0.9);
    }

    // ---- the yard behind the Happy Rice block ----------------------------------------------------
    clothesLine(b, -99.4, -247.4, -0.28, 5, summer);
    bikeRack(b, -114.6, -246.2, -0.28, 7, (i) => (i % 3 ? bikes[(i * 4) % bikes.length] : null));
    for (const x of [-106, -108.2, -110.5]) bush(b, x, -247, 0.6);

    // ---- Kyrkogatan 4: flower beds by the house, a shed, washing, a trampoline, a compost ----------
    for (const [i, [x, z]] of ([[-194.4, -237.9], [-192.9, -237.4], [-191.4, -237.2], [-189.6, -236.7], [-202.6, -238.6]] as const).entries()) bush(b, x, z, 0.62 + (i % 2) * 0.12, blooms ? HYDRANGEA : undefined);
    for (const [x, z] of [[-186.5, -233.2], [-185.1, -233.7], [-187.6, -234.1], [-205.8, -235.6]] as const) bush(b, x, z, 0.55, blooms ? SPIREA : undefined);
    shed(b, -213.6, -246.4, 0.21);
    clothesLine(b, -207.6, -243, 1.78, 4.4, summer);
    if (month >= 4 && month <= 10) trampoline(b, -211.8, -239.2);
    compost(b, -217, -245.6, 0.21);
    if (summer) picnicTable(b, -205.2, -248.2, 0.21);
}
