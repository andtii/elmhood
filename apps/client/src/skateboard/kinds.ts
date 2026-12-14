// The three things one rolls on: a skateboard, a longboard and a sparkcykel (kick scooter). Their
// numbers (how each one pushes, rolls, turns and pops) and what the picker says of them. Pure.

export type BoardKind = 'skate' | 'long' | 'kick';
export const BOARD_KINDS: readonly BoardKind[] = ['skate', 'long', 'kick'];

export type BoardSpec = {
    name: string;          // Swedish, for the picker and the prompts
    tag: string;
    blurb: string;
    cruise: number;        // m/s pushing
    sprint: number;        // m/s pushing with Shift
    top: number;           // m/s at most, downhill
    accel: number;         // m/s² pushing
    coast: number;         // m/s² lost rolling on asphalt
    brake: number;         // m/s² dragging a foot (S)
    turn: number;          // rad/s at most
    grip: number;          // m/s² sideways at most (how hard it carves)
    pop: number;           // m: the highest ollie (or hop)
    flips: boolean;        // can flip in the air
    rails: boolean;        // grinds round rails (else only ledges, benches and kerbs)
    balance: number;       // how hard a grind is to hold (1: a skateboard's)
    climb: number;         // m: the highest kerb it rolls up without an ollie
    stats: [string, number, string][];   // the picker: label, 0..10, note
    tricks: string[];
};

export const BOARDS: Record<BoardKind, BoardSpec> = {
    skate: {
        name: 'Skateboard', tag: 'Gata & park',
        blurb: 'Den vanliga brädan. Höga ollies, flips och grind på allt med en kant. Svänger skarpt, men skumpar på gatsten.',
        cruise: 6.5, sprint: 8, top: 12, accel: 2.8, coast: 0.35, brake: 4, turn: 2.6, grip: 7, pop: 0.55,
        flips: true, rails: true, balance: 1, climb: 0.12,
        stats: [['Fart', 6, '6,5 m/s'], ['Pop', 9, '55 cm'], ['Grind', 9, 'allt'], ['Sväng', 6, 'skarp'], ['Lätt att åka', 5, '']],
        tricks: ['Ollie', 'Kickflip', 'Heelflip', 'Shove-it', '50-50', 'Boardslide', 'Grab', 'Air'],
    },
    long: {
        name: 'Longboard', tag: 'Kryssa & nedför',
        blurb: 'Lång, mjuk och snabb. Carvar djupt, glider länge och sladdar mot kanter. Gjord för backen ner från Hallandsvägens bro.',
        cruise: 8.5, sprint: 10, top: 15, accel: 2.2, coast: 0.2, brake: 3.5, turn: 2.0, grip: 9.5, pop: 0.22,
        flips: false, rails: false, balance: 1.3, climb: 0.1,
        stats: [['Fart', 9, '8,5 m/s'], ['Pop', 3, '20 cm'], ['Grind', 4, 'kantslide'], ['Sväng', 9, 'carve'], ['Lätt att åka', 7, '']],
        tricks: ['Carve', 'Powerslide', 'Kantslide', 'Tuck'],
    },
    kick: {
        name: 'Sparkcykel', tag: 'För alla',
        blurb: 'Sparka för att åka, styr med styret. Stabil på grus och lätt på telefonen. Pegs för grind, och styret kan snurra.',
        cruise: 6, sprint: 7.5, top: 11, accel: 3.4, coast: 0.45, brake: 5, turn: 3.0, grip: 6.5, pop: 0.45,
        flips: true, rails: true, balance: 0.6, climb: 0.14,
        stats: [['Fart', 5, '6 m/s'], ['Pop', 7, '45 cm'], ['Grind', 7, 'pegs'], ['Sväng', 5, 'stabil'], ['Lätt att åka', 10, '']],
        tricks: ['Bunny hop', 'Tailwhip', 'Barspin', 'Peg grind', 'Fakie'],
    },
};

/** What a trick is called, by the anim it shows and the kind ridden. */
export function trickName(kind: BoardKind, anim: string): string {
    const kick = kind === 'kick';
    switch (anim) {
        case 'sb-flip': return kick ? 'Tailwhip' : 'Kickflip';
        case 'sb-heel': return kick ? 'Barspin' : 'Heelflip';
        case 'sb-shove': return kick ? 'Barspin' : 'Shove-it';
        case 'sb-grab': return kick ? 'No-hander' : 'Indy grab';
        case 'sb-grind': return kick ? 'Peg grind' : kind === 'long' ? 'Kantslide' : '50-50';
        case 'sb-slide': return kick ? 'Peg grind' : kind === 'long' ? 'Kantslide' : 'Boardslide';
        case 'sb-power': return 'Powerslide';
        default: return '';
    }
}
