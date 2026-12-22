// What grows before a house nobody has seen: as many trees and bushes, of the kinds and heights, as before the 194 houses whose
// front gardens were seen in Älmhult (looks.ts, `plants`): 9 in 10 have some, two in three a tree. Pure, from the house's id.
import { chance, weighted, type Mix, type PlantKind } from '@elmhood/town-kit';

/** How many gardens seen had none, one, two ... of them. */
const MANY: Mix<number> = [[0, 17], [1, 56], [2, 52], [3, 25], [4, 15], [5, 16], [6, 13]];
/** How many of each stood before the house. */
const KINDS: Mix<PlantKind> = [['bush', 200], ['fruit', 66], ['leafy', 58], ['thuja', 30], ['birch', 12], ['spruce', 8]];
/** Their heights (m): the lowest tenth, quarter, half, three quarters and nine tenths. */
const HIGH: Partial<Record<PlantKind, readonly number[]>> = { bush: [0.9, 1.3, 1.7, 2.2, 2.7], fruit: [2.3, 2.8, 3.5, 4, 5], leafy: [2.5, 3.2, 5, 8, 10.5], thuja: [1.8, 2, 3, 4, 6.5], birch: [4.5, 8, 11, 12, 13], spruce: [3, 6, 8, 11, 11] };

/** The plants before the house `id`, the tallest first: that one needs the most room. */
export function frontPlants(id: string): { kind: PlantKind; high: number }[] {
    return Array.from({ length: weighted(MANY, chance(id, 'front many')) }, (_, i) => {
        const kind = weighted(KINDS, chance(id, `front kind${i}`)), l = HIGH[kind]!, k = chance(id, `front high${i}`) * (l.length - 1), j = Math.min(l.length - 2, Math.floor(k));
        return { kind, high: l[j]! + (l[j + 1]! - l[j]!) * (k - j) };
    }).sort((a, b) => b.high - a.high);
}

/** How far from its middle a plant wants free ground (m): a tree's crown reaches over the path and the fence, but not into the wall. */
export const reach = (kind: PlantKind, high: number) => (kind === 'bush' ? 0.1 + high * 0.4 : kind === 'thuja' ? 0.4 + high * 0.06 : Math.min(1.9, 0.3 + high * 0.2));
