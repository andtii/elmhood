// The snags in Liatorp Adventures' quests: half way through, something goes wrong and has to be put
// right before the quest goes on. The watering can is empty, the mower runs dry, a gust takes a bag,
// a dog has run off after the pizzas. Nothing to fight: a snag is solved by fetching, asking,
// tinkering, catching or showing the way. Pure, tested (twists.test.ts).
import { TOMATOES, type NpcId, type XZ } from './places.ts';
import { cellAt, CELLS } from './mow.ts';

/** What a person hands over when asked, or what is fetched: named in the notes. */
export type Tool = 'kanna' | 'snore' | 'dunk' | 'spade' | 'stege';

export type Step =
    /** ask someone for help (they get a '?' over their head) */
    | { k: 'talk'; npc: NpcId; say: string; task: string }
    /** pick up a thing at a spot (a beam over it) */
    | { k: 'fetch'; at: XZ; tool: Tool; task: string; got: string }
    /** go to each spot (a beam over each) */
    | { k: 'use'; at: XZ[]; task: string; done: string }
    /** hit the moving mark in the green field `hits` times (J or a tap), standing at `at` */
    | { k: 'timing'; at: XZ; hits: number; title: string; verb: string; task: string }
    /** catch something the wind (or a slope) keeps taking off, inside `r` metres of `from` */
    | { k: 'chase'; from: XZ; r: number; what: 'pase' | 'nalle'; task: string; got: string }
    /** someone small follows you when you are near: show them the way to `to` */
    | { k: 'escort'; from: XZ; to: XZ; who: 'hund' | 'ankunge'; task: string; done: string };

export interface Twist {
    /** how far through the quest it happens: a share of the goal, 0..1 */
    after: number;
    title: string;
    /** what has happened, in the note at the top */
    text: string;
    steps: Step[];
}

/** A spot in the middle of the pitch's half to be mown. */
const MID: XZ = (() => { const c = cellAt(Math.floor(CELLS / 2)); return [c.x, c.z]; })();
/** Where the hydrant under the snow is. */
export const SNOWED: XZ = [7740.5, -12520];

const MOWER: Twist = {
    after: 0.4, title: 'Klipparen tystnade!',
    text: 'Klipparen hostar till och stannar. Bensinen är slut! Micke på macken har en dunk.',
    steps: [
        { k: 'talk', npc: 'micke', task: 'Be Micke på macken om bensin', say: 'Slut på bensin? Det händer den bästa. Här, ta dunken, och dra ordentligt i snöret när du startar!' },
        { k: 'timing', at: MID, hits: 3, title: 'Starta klipparen', verb: 'Dra', task: 'Tanka och starta klipparen mitt på planen' },
    ],
};

const GUST: Twist = {
    after: 0.5, title: 'En vindpust!',
    text: 'En vindpust tar tag i skräppåsen och den far iväg! Spring ikapp den.',
    steps: [{ k: 'chase', from: [7703, -12572], r: 9, what: 'pase', task: 'Fånga skräppåsen som blåser iväg', got: 'Fångad! Påsen är tillbaka i handen.' }],
};

export const TWISTS: Record<string, Twist> = {
    gurkor: {
        after: 0.5, title: 'Plantorna hänger!',
        text: 'Det har inte regnat på länge och gurkplantorna hänger med bladen. De behöver vatten innan resten växer till sig.',
        steps: [
            { k: 'fetch', at: [7783.5, -12586], tool: 'kanna', task: 'Hämta vattenkannan vid kranen', got: 'Du tog vattenkannan. Den skvalpar!' },
            { k: 'use', at: [[7787.5, -12574], [7787.5, -12570]], task: 'Vattna gurkbäddarna', done: 'Bädden är vattnad' },
        ],
    },
    tomater: {
        after: 0.5, title: 'Plantorna föll omkull!',
        text: 'Blåsten har vält tre tomatplantor. Hasse har snöre att binda upp dem med.',
        steps: [
            { k: 'talk', npc: 'hasse', task: 'Be Hasse om snöre', say: 'Omkull? Typiskt blåsten. Här är snöre, knyt fast dem vid pinnarna så klarar de sig.' },
            { k: 'use', at: [TOMATOES[1]!, TOMATOES[5]!, TOMATOES[8]!], task: 'Bind upp de tre tomatplantorna', done: 'Plantan står igen' },
        ],
    },
    klippa: MOWER,
    'klippa-igen': MOWER,
    skrap: GUST,
    'skrap-igen': GUST,
    brandposter: {
        after: 0.4, title: 'En brandpost saknas!',
        text: 'Britt ringer: det finns en sjätte brandpost, men den är helt översnöad. Hämta spaden hos henne.',
        steps: [
            { k: 'talk', npc: 'britt', task: 'Hämta spade och nyckel hos Britt', say: 'Den vid Bergkvistavägen glömde jag! Ta spaden, och nyckeln, locket brukar frysa fast.' },
            { k: 'use', at: [SNOWED], task: 'Skotta fram brandposten vid Bergkvistavägen', done: 'Brandposten är framskottad' },
            { k: 'timing', at: SNOWED, hits: 3, title: 'Vrid loss locket', verb: 'Vrid', task: 'Vrid loss det fastfrusna locket' },
        ],
    },
    bocker: {
        after: 0.5, title: 'En bok i trädet!',
        text: 'Någon har kastat upp en bok i ett träd på skolgården. Det står en stege vid skolans förråd.',
        steps: [
            { k: 'fetch', at: [8150, -12476], tool: 'stege', task: 'Hämta stegen vid skolans förråd', got: 'Du bär stegen. Akta huvudet!' },
            { k: 'use', at: [[8131.5, -12495]], task: 'Ställ stegen mot trädet och klättra upp', done: 'Du fick ner boken' },
        ],
    },
    pizza: {
        after: 0.5, title: 'Sigge har rymt!',
        text: 'En hund kommer springande efter pizzadoften. Det är Sigge från Tegnérvägen! Visa honom vägen hem.',
        steps: [{ k: 'escort', from: [8195, -12513], to: [8229, -12547], who: 'hund', task: 'Gå med Sigge hem till Tegnérvägen', done: 'Sigge är hemma igen och viftar på svansen' }],
    },
    nallar: {
        after: 0.55, title: 'Nallen rullar iväg!',
        text: 'En nalle satt i en leksaksbil, och nu rullar bilen iväg över gräset! Spring ikapp.',
        steps: [{ k: 'chase', from: [8085, -12536], r: 8, what: 'nalle', task: 'Fånga nallen i leksaksbilen', got: 'Fångad! Nallen kör inte mer i dag.' }],
    },
    ankor: {
        after: 0.5, title: 'En ankunge har gått vilse!',
        text: 'Ankmamman kvackar oroligt. En ankunge har vandrat bort mot skogen. Hitta den och led den tillbaka.',
        steps: [{ k: 'escort', from: [7748, -12902], to: [7707.4, -12921.2], who: 'ankunge', task: 'Led ankungen tillbaka till dammen', done: 'Ankungen simmar till sin mamma' }],
    },
};

export const twistOf = (questId: string): Twist | undefined => TWISTS[questId];

/** Every spot a snag uses, for the test of the places. */
export const twistSpots = (): [string, XZ][] => Object.entries(TWISTS).flatMap(([id, t]) => t.steps.flatMap((s): [string, XZ][] => {
    if (s.k === 'fetch' || s.k === 'timing') return [[id, s.at]];
    if (s.k === 'use') return s.at.map((p): [string, XZ] => [id, p]);
    if (s.k === 'chase') return [[id, s.from]];
    if (s.k === 'escort') return [[id, s.from], [id, s.to]];
    return [];
}));
