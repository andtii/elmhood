// The gardens round the old villas and the Krongatan houses, and the flats' courtyards. Nobody can
// see them from the street and there are no photos: what stands in them is made up, of the kind
// that does stand behind such houses in Älmhult.
import { Color } from 'three';
import {
    beds, bench, bicycle, bikeHoops, BIKES, carpetRack, compost, dryer, greenhouse, grill, hedge, patio, pickets, picnicTable, playhouse,
    refuseHouse, sandbox, shrubs, spot, swings, trampoline, woodpile, type Yard,
} from './furniture.ts';
import type { UV } from './kit.ts';

const c = (s: string) => new Color(s);
const PINK = c('#c9537d'), WHITE = c('#eeeae4'), LILAC = c('#8a5bb8'), FALU = c('#84291c'), BLUE = c('#3a6ea8'), GREEN = c('#4c8a4a');
/** The way Prinsgatan and the houses along it run. */
const PRINS = -1.02;

/** Small fruit trees and birches in the gardens (drawn with the town's own trees). */
export const GARDEN_TREES: UV[] = [[277.2, -119.6], [291.6, -171.4], [299.6, -167.8], [352.6, -87.4], [362.4, -90.2], [371, -81.6], [260.2, -107.2], [330.6, -97.8]];

export function villaGardens(b: Yard) {
    // Prinsgatan 5, by the lane: a long narrow garden behind the house
    patio(b, 276, -124.6, PRINS, WHITE);
    dryer(b, 278.6, -111.4);
    beds(b, 281, -134.6, PRINS);
    hedge(b, [[273.6, -129.5], [273, -121.8], [275.6, -114.2], [278.4, -107.6]], 0.6, 1.2);
    shrubs(b, [283.2, -107.6], [279.8, -111], 3, 0.5, PINK);

    // Prinsgatan 3, the yellow villa at the bend of the lane
    patio(b, 260.6, -103.4, 0.5, null, c('#94683f'));
    greenhouse(b, 257.6, -99.6, 1.4);
    compost(b, 260.4, -89.7, 0.5);
    grill(b, 263.2, -104.6);
    shrubs(b, [262.6, -94], [264.6, -91], 3, 0.45, LILAC);
    hedge(b, [[256.9, -107], [257.2, -103.2]], 0.6, 1.1);

    // Prinsgatan 11, the long house by the turning: swings and a trampoline on the lawn
    patio(b, 300.4, -161.2, 0.54, c('#b5553f'));
    trampoline(b, 296.4, -164.6, BLUE);
    swings(b, 292.6, -156.4, 0.9, c('#8a4a36'));
    dryer(b, 304.6, -163.4);
    shrubs(b, [303.2, -157.2], [308.4, -154.4], 5, 0.5, WHITE);
    hedge(b, [[313.6, -160.2], [306.6, -171.2]], 0.7, 1.2);

    // Köpmangatan's corner villa
    patio(b, 313.4, -166.9, 0.58, c('#c9b074'));
    woodpile(b, 310.2, -176.6, PRINS);
    shrubs(b, [310, -171.4], [308.6, -173.8], 2, 0.6, LILAC);
    bicycle(b, spot(b, 322.8, -169.2, PRINS), 0, 0, BIKES[2]);

    // the villa in the fork of the lane, its lawn behind it
    patio(b, 290.4, -175.4, -0.96, null);
    greenhouse(b, 291.6, -164.4, 0.2);
    playhouse(b, 298.2, -178.6, -0.9, FALU);
    trampoline(b, 296.8, -185.2, GREEN);
    beds(b, 298.4, -172, 1.2, 2);
    shrubs(b, [286.4, -160.6], [289.6, -159.2], 3, 0.5, PINK);

    // Norra Parkgatan 4
    patio(b, 297.4, -81.6, 1.0, c('#5c7f66'));
    grill(b, 294.8, -80);
    dryer(b, 323.6, -79.8);
    trampoline(b, 320.4, -92.4, BLUE);
    woodpile(b, 318.6, -74.8, -1.02);
    hedge(b, [[286.4, -78.4], [300.4, -69.2]], 0.7, 1.1);
    hedge(b, [[308.4, -64], [323.8, -54]], 0.7, 1.1);
    shrubs(b, [303.4, -73.2], [304.8, -72.3], 2, 0.5, WHITE);

    // Norra Parkgatan 6, the big one, its garden running back to the flats' hedges
    patio(b, 360.8, -74.2, 0.58, c('#b5553f'));
    playhouse(b, 366.6, -84.6, 0.4, c('#e6d296'));
    swings(b, 356.6, -88.8, 0.3);
    sandbox(b, 363.4, -86.4, 0.4, 1);
    dryer(b, 343.2, -71.6);
    beds(b, 349, -79.4, 0.58, 2);
    compost(b, 345.2, -92.4, 0.4);
    shrubs(b, [331.4, -57.6], [335.4, -63.8], 5, 0.5, LILAC);
    pickets(b, [[324.6, -57], [331.4, -52.6]], WHITE);

    // Norra Parkgatan 8, at the corner of Krongatan
    patio(b, 372.4, -50.2, 0.57, null);
    greenhouse(b, 365.4, -56.6, 0.57);
    woodpile(b, 382.2, -57.4, -0.99);
    hedge(b, [[355.4, -46], [367.2, -64.4]], 0.7, 1.3);
    bicycle(b, spot(b, 375.6, -55.2, 0.57), 0, 0, BIKES[1]);
    shrubs(b, [358.4, -39], [362.4, -36.4], 4, 0.5, PINK);
}

export function krongatan(b: Yard) {
    // between the houses: what their children and their washing need
    sandbox(b, 466.8, -202, 0.1);
    bench(b, 463.6, -200.6, -0.12, 1.8);
    swings(b, 441.6, -181.4, 0.5);
    for (const [x, z] of [[446.4, -182.6], [450.4, -182.2]] as const) dryer(b, x, z);
    carpetRack(b, 447, -240, 0.1);
    bikeHoops(b, 444.2, -229.9, -0.05, 5, 0.7);
    bikeHoops(b, 463.4, -213.4, -0.85, 5, 0.6);
    picnicTable(b, 466.8, -184.2, -0.1);
    shrubs(b, [454.6, -199], [457, -191], 4, 0.5, WHITE);
    shrubs(b, [487.4, -229.6], [489, -218.6], 5, 0.55, PINK);
    shrubs(b, [437.4, -222.6], [436.4, -214.8], 4, 0.5, LILAC);
}

export function courtyards(b: Yard) {
    const A = 0.57; // the way Köpmangatan and the long house run
    // the long house's yard, towards Köpmangatan
    sandbox(b, 403.6, -170.8, A, 1.4);
    swings(b, 396.4, -175.2, A, c('#4c6b55'));
    bench(b, 405.8, -172.6, A, 1.8);
    bench(b, 400.2, -173.6, A, 1.8);
    picnicTable(b, 411.6, -163.4, A);
    carpetRack(b, 420.6, -162.2, A);
    bikeHoops(b, 390.6, -186.4, A, 6, 0.6);
    bikeHoops(b, 424.6, -164.6, A, 5, 0.6);
    refuseHouse(b, 382.6, -172.8, A, c('#7d5a42'));
    shrubs(b, [414.4, -145.4], [418.4, -150.6], 4, 0.6, WHITE);
    // the yards behind the blocks on Prinsgatan
    carpetRack(b, 351.4, -144.4, PRINS);
    picnicTable(b, 354.8, -149.8, A);
    bikeHoops(b, 344.2, -144.2, PRINS, 5, 0.6);
    sandbox(b, 350.8, -136.8, A);
    bench(b, 348.4, -139.4, A, 1.8);
    bikeHoops(b, 326.6, -118.8, PRINS, 5, 0.5);
    carpetRack(b, 333.6, -117.6, PRINS);
    picnicTable(b, 331, -111.4, A);
    bench(b, 338.6, -118.6, A, 1.8);
    // and behind those on Krongatan
    picnicTable(b, 378.2, -119.4, PRINS);
    carpetRack(b, 356.8, -131.2, PRINS);
    bikeHoops(b, 399.6, -102.6, PRINS, 5, 0.6);
    carpetRack(b, 396.2, -106.6, PRINS);
    picnicTable(b, 391.4, -105.4, A);
    bikeHoops(b, 386.4, -80.6, PRINS, 5, 0.5);
    sandbox(b, 376, -78.6, A);
    bench(b, 378.8, -80.8, A, 1.8);
    carpetRack(b, 382.6, -86.6, A);
}
