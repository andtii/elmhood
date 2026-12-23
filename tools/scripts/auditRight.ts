// Places the town audit finds that somebody has looked at, in the game or in life, and that are right as they are. Each by its
// kind, within a few metres, and why; what else goes wrong there is still found. A place that is nobody's fault of a sort the
// rules can know goes in townRules.ts instead.
import type { Fault, Kind } from './townRules.ts';

const WITHIN = 4;
export const RIGHT: readonly { kind: Kind; at: [number, number]; why: string }[] = [
    { kind: 'surface-flips', at: [-105, -207], why: 'Köpmangatan: grey concrete blocks for some 65 m, asphalt before and after (seen in Street View, May 2026)' },
    { kind: 'door-wall', at: [-1055.9, -413.9], why: 'the hedge has an opening where the door\'s path goes through' },
    { kind: 'path-short', at: [228.6, -31.4], why: 'the steps are Kommunhuset\'s own stair, drawn with the house' },
    { kind: 'path-nowhere', at: [249.1, -886.4], why: 'a path in among the allotments' },
    { kind: 'door-away', at: [-1077.6, -409.8], why: 'the house has a street on every side, and a path from the door to its own' },
    { kind: 'door-away', at: [1558.4, -621.2], why: 'the row\'s doors are to the path between the rows' },
    { kind: 'pavement-ground', at: [64.8, 642.3], why: 'the narrow green between a car park and the street' },
    { kind: 'path-door', at: [-1235.2, 1055.6], why: 'the drive of two strips of slabs to the open part its door is in is laid by hand (tile.tsx)' },
    // streets that end blunt in life too (looked at for #891, December 2026: from the street, or where none is shown from the air)
    { kind: 'path-nowhere', at: [-1639.4, -1347.5], why: 'Tubslingan: a new street that stops in cleared land (from the air)' },
    { kind: 'path-nowhere', at: [-1767.5, -366.2], why: 'Rekreationsgatan: not built farther yet (from the air)' },
    { kind: 'path-nowhere', at: [122.7, 2289.7], why: 'Värmevägen: ends at barrier boards, grass behind them (Street View, May 2026)' },
    // small greens that belong where they are
    { kind: 'scrap', at: [159.8, -134.2], why: 'a bed beside the garden\'s path, by the square' },
    { kind: 'scrap', at: [74.3, -24.2], why: 'grass between a path and the pavement' },
    { kind: 'scrap', at: [360.3, -285.7], why: 'an island with a kerb at a row\'s end' },
    { kind: 'scrap', at: [10.8, 407.3], why: 'grass along a house\'s forecourt' },
    { kind: 'scrap', at: [-665.7, -589.7], why: 'the green middle of a turning place' },
    { kind: 'scrap', at: [202.3, -61.7], why: 'grass between two paths' },
    { kind: 'scrap', at: [114.8, -241.7], why: 'the corner of a garden by the pavement' },
    { kind: 'scrap', at: [334.3, 2294.8], why: 'the strip between a dual carriageway\'s halves' },
    { kind: 'scrap', at: [336.8, 2284.3], why: 'the same' },
    { kind: 'scrap', at: [1400.8, 444.8], why: 'the strip between a dual carriageway\'s halves' },
    { kind: 'scrap', at: [-1038.2, -1660.2], why: 'grass between two drives' },
    // the villages, looked at in the game (#891, December 2026)
    { kind: 'scrap', at: [-15520.2, 6983.8], why: 'grass between Hallaryd church\'s wall and the path round it' },
    { kind: 'scrap', at: [13331.8, -16420.7], why: 'the green middle of a fork in a street' },
    { kind: 'scrap', at: [4698.8, -9996.2], why: 'the green in the fork of two paths by Möckeln' },
    { kind: 'tunnel-hollow', at: [5790.3, -10014.3], why: 'a track down through the wood: half a metre in ten, nothing one sees' },
];
export const isRight = (f: Pick<Fault, 'kind' | 'x' | 'z'>) => RIGHT.some((r) => r.kind === f.kind && Math.hypot(r.at[0] - f.x, r.at[1] - f.z) < WITHIN);
