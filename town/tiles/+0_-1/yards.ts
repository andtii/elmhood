// The yards behind the houses: what their children, their washing and their bicycles need. Few of
// them can be seen from a street and there are no open pictures: what stands in them is made up,
// of the kind that does stand behind such houses in Älmhult.
import { Color } from 'three';
import {
    beds, bench, bikeHoops, carpetRack, compost, dryer, grill, patio, picnicTable, playhouse, refuseHouse, sandbox, shrubs, swings, trampoline,
    type Yard,
} from '@elmhood/town-kit';

const c = (s: string) => new Color(s);
const PINK = c('#c9537d'), WHITE = c('#eeeae4'), LILAC = c('#8a5bb8'), FALU = c('#84291c'), BLUE = c('#3a6ea8'), FRAME = c('#4c6b55');
/** The way the streets run: east along them, and across. */
const A = 0.18, B = A + Math.PI / 2;

/** Between Torggatan's brick block and Linnégatan 2. */
export function torggatan(b: Yard) {
    bikeHoops(b, 97.4, 4.4, B, 5, 0.7);
    sandbox(b, 99, 18, A);
    bench(b, 101.6, 18.4, B + Math.PI, 1.8);
    swings(b, 98.2, 31, B, FRAME);
    picnicTable(b, 93, 38.4, B);
    carpetRack(b, 91.6, 45, A);
    shrubs(b, [99.4, 1.6], [102.4, 2.2], 3, 0.5, WHITE);
    // Linnégatan 2's garden, a hedge round it
    patio(b, 113.4, 31.4, A, c('#c9b074'));
    grill(b, 110, 30.2);
    trampoline(b, 109, 25.6, BLUE);
    dryer(b, 116.4, 24.2);
    beds(b, 106.6, 32, B);
    compost(b, 104.6, 24.6, A);
    playhouse(b, 115, 18.6, B, FALU);
    shrubs(b, [117.2, 29], [116.2, 34.6], 4, 0.45, PINK);
}

/** The yard inside Norra Esplanaden 7 and 9, Södra Esplanaden 2A and Linnégatan. */
export function esplanadenYard(b: Yard) {
    swings(b, 155.2, 44, B, FRAME);
    sandbox(b, 156, 50, A, 1.4);
    bench(b, 158.6, 50.4, B + Math.PI, 1.8);
    bench(b, 155.8, 53.2, A, 1.8);
    picnicTable(b, 154.8, 57.4, B);
    carpetRack(b, 156.8, 61.6, A);
    bikeHoops(b, 163.2, 42.2, A, 4, 0.7);
    picnicTable(b, 171.6, 59.4, A);
    dryer(b, 170.4, 55.2);
    shrubs(b, [163.6, 33.4], [162.4, 39], 4, 0.5, WHITE);
}

/** The lawn between the flats above Knutsgatan. */
export function knutsgatan(b: Yard) {
    carpetRack(b, 75, 172, A);
    sandbox(b, 73.4, 178, A, 1.4);
    bench(b, 76, 178.4, B + Math.PI, 1.8);
    swings(b, 71.6, 184.4, B, FRAME);
    picnicTable(b, 71.4, 191, B);
    for (const [x, z] of [[68.4, 196], [71.4, 197.4]] as const) dryer(b, x, z);
    shrubs(b, [76.6, 182], [74, 194], 6, 0.5, LILAC);
    shrubs(b, [71.6, 170], [69.8, 180], 5, 0.5, PINK);
}

/** The lawns by the yellow house and the two towers. */
export function southLawns(b: Yard) {
    picnicTable(b, 138.4, 161, A);
    for (const [x, z] of [[136.8, 169.4], [136, 173.6]] as const) dryer(b, x, z);
    bikeHoops(b, 134.4, 165.4, B, 4, 0.6);
    shrubs(b, [133.4, 156.4], [132.4, 159.4], 2, 0.5, WHITE);
    shrubs(b, [130, 177], [129.2, 181], 3, 0.5, WHITE);

    swings(b, 210.4, 207.4, A, FRAME);
    sandbox(b, 205.2, 208.6, A, 1.5);
    bench(b, 205.8, 211.4, A, 1.8);
    bench(b, 211, 211.4, A, 1.8);
    picnicTable(b, 219.4, 206.4, B);
    carpetRack(b, 219, 212, A);
    bikeHoops(b, 190.2, 200.6, A, 5, 0.6);
    shrubs(b, [219.6, 189], [217.4, 201], 6, 0.6, PINK);
}

/** The gardens by the dark brown house, and behind Norra Esplanaden 1 and 3. */
export function smallGardens(b: Yard) {
    patio(b, 79.6, 97.4, A, null);
    dryer(b, 82.4, 93);
    trampoline(b, 75.4, 101, FRAME);
    shrubs(b, [77.2, 84.6], [78.6, 80.6], 3, 0.5, LILAC);
    sandbox(b, 82, 66, A);
    beds(b, 81.6, 72.6, A);
    dryer(b, 85.4, 69.4);

    carpetRack(b, 225.4, 74, B);
    sandbox(b, 225, 65.4, A);
    bench(b, 227.4, 65, B + Math.PI, 1.8);
    bikeHoops(b, 223, 79.4, B, 5, 0.7);
    picnicTable(b, 224.4, 68.6, A);
    refuseHouse(b, 226.2, 60.4, A, c('#7d5a42'));
    bench(b, 219.6, 27.4, A, 2);
    picnicTable(b, 224.4, 30.4, A);
    shrubs(b, [217.2, 24.4], [222.4, 25.4], 4, 0.5, PINK);
}
