// Plain cabinet data. The room can show the tables without loading the pinball engine.
import { NEON } from './kit.ts';
import type { RAMPS } from './ramp.ts';

type V = [number, number];
export type TableLayout = {
    id: string;
    title: string;
    colour: string;
    wall: string;
    route: keyof typeof RAMPS;
    objective: string;
    bumpers: [number, number, number][];
    targets: [V, V, string][];
    reward: 'steam' | 'lighthouse' | 'multiball';
    rewardWord: string;
    blurb: string;
};

// The three tables.

const ANGA: TableLayout = {
    id: 'anga', route: 'express', objective: 'Bygg tryck med tre träffar och skjut upp på bron', title: 'Ånga!', colour: NEON.orange, wall: '#c87a3a',
    bumpers: [[80, 92, 13], [142, 92, 13], [111, 136, 14]],
    targets: [[[46, 132], [64, 132], 'Å'], [[68, 132], [86, 132], 'N'], [[136, 132], [154, 132], 'G'], [[158, 132], [176, 132], 'A']],
    reward: 'steam', rewardWord: 'FULL ÅNGA',
    blurb: 'Lokstallets eget flipperbord: fäll ÅNGA för dubbla poäng',
};

const MOCKELN: TableLayout = {
    id: 'mockeln', route: 'harbor', objective: 'Tänd alla tre bojar och träffa fyren för kulräddning', title: 'Möckeln by Night', colour: NEON.violet, wall: '#4a6cff',
    bumpers: [[70, 124, 12], [152, 124, 12], [111, 82, 16]],
    targets: [[[210, 104], [210, 122], 'S'], [[210, 126], [210, 144], 'J'], [[210, 148], [210, 166], 'Ö'], [[210, 170], [210, 188], 'N']],
    reward: 'lighthouse', rewardWord: 'FYREN',
    blurb: 'Natt över sjön: fäll SJÖN så tänds fyren och räddar kulorna',
};

const PLATTA: TableLayout = {
    id: 'platta', route: 'dispatch', objective: 'Fäll 1–4 i ordning för leveransbonus', title: 'Platta paket', colour: NEON.amber, wall: '#2f6fd8',
    bumpers: [[59, 126, 12], [151, 102, 12], [161, 152, 12]],
    targets: [[[66, 58], [86, 58], '1'], [[90, 58], [110, 58], '2'], [[114, 58], [134, 58], '3'], [[138, 58], [158, 58], '4']],
    reward: 'multiball', rewardWord: 'EXTRA PAKET',
    blurb: 'Fäll 1-2-3-4 och få ett extra paket på bordet',
};

export const LAYOUTS = [ANGA, MOCKELN, PLATTA];
