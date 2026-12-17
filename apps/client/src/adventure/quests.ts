// Liatorp Adventures' quests: who gives them, what they ask, what they give. Helping out, finding,
// tidying, delivering: nothing to fight. Pure, tested (quests.test.ts).
import { BOOKS, CUCUMBERS, DOORS, DUCKS, HYDRANTS, LITTER, TEDDIES, TOMATOES, type NpcId, type Spot } from './places.ts';
import { levelOf, type QuestRec, type Save } from './progress.ts';
import { twistOf, type Step } from './twists.ts';

/** What can be picked up: each is drawn in its own way (World.tsx). */
export type Item = 'gurka' | 'tomat' | 'bok' | 'skrap' | 'nalle';
/** What is done at a spot by going there. */
export type Errand = 'brandpost' | 'pizza' | 'brod';

export type Goal =
    | { kind: 'talk'; to: NpcId[] }
    | { kind: 'collect'; item: Item | 'gronsak'; at: [number, number][]; need: number }
    | { kind: 'visit'; errand: Errand; at: Spot[] }
    | { kind: 'mow'; need: number };

export interface Quest {
    id: string;
    giver: NpcId;
    title: string;
    /** what the giver says when they offer it */
    offer: string;
    /** what is to be done, short, for the tracker */
    task: string;
    /** what the giver says when it is handed in */
    thanks: string;
    /** the level it takes */
    level: number;
    /** quests to have handed in first */
    after: string[];
    goal: Goal;
    xp: number;
    coins: number;
    /** can be done again this many minutes after it was handed in */
    again?: number;
    /** extra coins when handed in within this many seconds of being taken */
    quick?: { s: number; coins: number };
}

const MAIN = ['gurkor', 'tomater', 'klippa', 'skrap', 'brandposter', 'bocker', 'pizza', 'nallar', 'ankor'];

export const QUESTS: Quest[] = [
    {
        id: 'valkommen', giver: 'greta', title: 'Välkommen till Liatorp', level: 1, after: [], xp: 50, coins: 10,
        offer: 'Hej och välkommen! Här i Liatorp hjälps vi åt. Gå och hälsa på Hasse på ICA, han behöver alltid en hjälpande hand.',
        task: 'Hälsa på Hasse på ICA', thanks: 'Där är du ju! Greta sa att du var på väg.',
        goal: { kind: 'talk', to: ['hasse'] },
    },
    {
        id: 'gurkor', giver: 'hasse', title: 'Gurkor till hyllan', level: 1, after: ['valkommen'], xp: 120, coins: 25,
        offer: 'Gurkhyllan är tom! Odlingslotterna bakom butiken är fulla av gurkor. Kan du plocka åtta åt mig?',
        task: 'Plocka gurkor i odlingslotten', thanks: 'Vilka fina gurkor! De går åt på en timme.',
        goal: { kind: 'collect', item: 'gurka', at: CUCUMBERS, need: 8 },
    },
    {
        id: 'tomater', giver: 'hasse', title: 'Tomater, tack!', level: 2, after: ['gurkor'], xp: 160, coins: 30,
        offer: 'Nu vill alla ha tomater också. Tio röda, mogna, från lotten bakom butiken. De gröna får sitta kvar!',
        task: 'Plocka mogna tomater', thanks: 'Perfekt! Ta en titt i butiken när du har pengar över.',
        goal: { kind: 'collect', item: 'tomat', at: TOMATOES, need: 10 },
    },
    {
        id: 'klippa', giver: 'ingvar', title: 'Klipp planen', level: 2, after: ['valkommen'], xp: 220, coins: 40,
        offer: 'Matchen är på lördag och gräset står till knäna. Ta gräsklipparen och klipp den södra planhalvan åt mig, är du snäll.',
        task: 'Klipp den södra planhalvan', thanks: 'Som en biljardduk! Laget kommer att älska det.',
        goal: { kind: 'mow', need: 0.85 },
    },
    {
        id: 'skrap', giver: 'micke', title: 'Skräpplockarna', level: 2, after: ['valkommen'], xp: 160, coins: 30,
        offer: 'Blåsten har dragit runt skräp kring macken och pizzerian. Plocka upp tolv bitar, så bjuder jag på något.',
        task: 'Plocka skräp kring macken', thanks: 'Snyggt! Nu är det rent och fint igen.',
        goal: { kind: 'collect', item: 'skrap', at: LITTER, need: 12 },
    },
    {
        id: 'brandposter', giver: 'britt', title: 'Kolla brandposterna', level: 3, after: ['valkommen'], xp: 220, coins: 40,
        offer: 'Varje vinter ser vi till att brandposterna går att hitta. Gå runt till de fem på listan och borsta av dem.',
        task: 'Besök brandposterna', thanks: 'Alla fem fria och synliga. Tack, nu sover jag gott i natt.',
        goal: { kind: 'visit', errand: 'brandpost', at: HYDRANTS },
    },
    {
        id: 'bocker', giver: 'fia', title: 'Borttappade böcker', level: 3, after: ['valkommen'], xp: 200, coins: 35,
        offer: 'Klassen läste ute på rasten och nu ligger böckerna överallt på skolgården. Kan du samla ihop alla åtta?',
        task: 'Samla böcker på skolgården', thanks: 'Alla åtta! Du får ett guldstjärna-klistermärke. Och lite pengar.',
        goal: { kind: 'collect', item: 'bok', at: BOOKS, need: 8 },
    },
    {
        id: 'pizza', giver: 'pino', title: 'Pizzabudet', level: 4, after: ['valkommen'], xp: 280, coins: 45, quick: { s: 300, coins: 25 },
        offer: 'Fyra beställningar och mitt bud är sjukt! Kör ut pizzorna åt mig. Är de framme inom fem minuter är de varma, och då blir det dricks.',
        task: 'Lämna pizzor vid dörrarna', thanks: 'Kunderna ringde och tackade! Bra jobbat, budet.',
        goal: { kind: 'visit', errand: 'pizza', at: DOORS },
    },
    {
        id: 'nallar', giver: 'pella', title: 'Nallejakten', level: 4, after: ['valkommen'], xp: 240, coins: 40,
        offer: 'Barnen har gömt sina nallar runt förskolan och glömt var. Sju stycken. Hittar du dem?',
        task: 'Hitta nallarna kring förskolan', thanks: 'Barnen jublar! Alla nallar är hemma igen.',
        goal: { kind: 'collect', item: 'nalle', at: TEDDIES, need: 7 },
    },
    {
        id: 'ankor', giver: 'agnes', title: 'Mata änderna', level: 5, after: ['valkommen'], xp: 260, coins: 40,
        offer: 'Jag har så ont i knät i dag. Kan du ta brödet och mata änderna på fyra ställen runt dammen?',
        task: 'Mata änderna runt dammen', thanks: 'Hör hur nöjda de låter! Tack, snälla du.',
        goal: { kind: 'visit', errand: 'brod', at: DUCKS },
    },
    {
        id: 'hjalte', giver: 'greta', title: 'Liatorps hjälte', level: 6, after: MAIN, xp: 400, coins: 100,
        offer: 'Hela byn pratar om dig! Gå en tackrunda: hälsa på Hasse, Ingvar, Britt och Pino. Sedan är du en riktig Liatorpare.',
        task: 'Tackrundan: Hasse, Ingvar, Britt och Pino', thanks: 'Där har vi ju Liatorps hjälte! Det här ska firas med fika.',
        goal: { kind: 'talk', to: ['hasse', 'ingvar', 'britt', 'pino'] },
    },
    // done again and again, once the first is done
    {
        id: 'skord', giver: 'hasse', title: 'Dagens skörd', level: 3, after: ['tomater'], xp: 80, coins: 15, again: 10,
        offer: 'Det har vuxit nytt i lotten! Sex grönsaker till, vilka som helst.',
        task: 'Plocka sex grönsaker', thanks: 'Tack! Kom tillbaka om en stund, det växer så det knakar.',
        goal: { kind: 'collect', item: 'gronsak', at: [...CUCUMBERS, ...TOMATOES], need: 6 },
    },
    {
        id: 'klippa-igen', giver: 'ingvar', title: 'Gräset växer igen', level: 4, after: ['klippa'], xp: 120, coins: 25, again: 15,
        offer: 'Det har regnat och gräset har tagit fart. Ett varv till med klipparen?',
        task: 'Klipp den södra planhalvan', thanks: 'Fint! Planen har aldrig sett bättre ut.',
        goal: { kind: 'mow', need: 0.85 },
    },
    {
        id: 'skrap-igen', giver: 'micke', title: 'Mer skräp', level: 3, after: ['skrap'], xp: 80, coins: 20, again: 10,
        offer: 'Nu har det blåst igen. Samma visa, tolv bitar?',
        task: 'Plocka skräp kring macken', thanks: 'Du är bäst. Rent igen!',
        goal: { kind: 'collect', item: 'skrap', at: LITTER, need: 12 },
    },
];

export const questById = (id: string) => QUESTS.find((q) => q.id === id);

export type QuestStatus = 'locked' | 'available' | 'active' | 'ready' | 'done' | 'resting';

/** How many of the goal are done, and how many it takes (mowing: cells out of `cells`). */
export function tally(q: Quest, rec: QuestRec | undefined, cells = 1): { got: number; need: number } {
    const got = rec?.s === 'active' ? new Set(rec.got).size : 0;
    const g = q.goal;
    if (g.kind === 'talk') return { got, need: g.to.length };
    if (g.kind === 'collect') return { got, need: g.need };
    if (g.kind === 'visit') return { got, need: g.at.length };
    return { got, need: Math.ceil(g.need * cells) };
}

/** Where quest `q` stands for this player now. `cells`: how many cells the pitch has (mow.ts). */
export function statusOf(q: Quest, save: Save, now: number, cells = 1): QuestStatus {
    const rec = save.quests[q.id];
    if (rec?.s === 'active') { const t = tally(q, rec, cells); return t.got >= t.need && !stepOf(q, rec) ? 'ready' : 'active'; }
    if (rec?.s === 'done') {
        if (!q.again) return 'done';
        if (now - (rec.doneAt ?? 0) < q.again * 60_000) return 'resting';
    }
    if (levelOf(save.xp).level < q.level) return 'locked';
    if (!q.after.every((a) => save.quests[a]?.s === 'done')) return 'locked';
    return 'available';
}

/** What hangs over a person's head: '?' a quest to hand in (or someone to greet for one), '!' one to take, or ''. */
export function markOf(npc: NpcId, save: Save, now: number, cells = 1): '!' | '?' | '' {
    let mark: '!' | '?' | '' = '';
    for (const q of QUESTS) {
        const s = statusOf(q, save, now, cells);
        if (q.giver === npc && s === 'ready') return '?';
        const st = s === 'active' ? stepOf(q, save.quests[q.id]) : undefined;
        if (st?.k === 'talk' && st.npc === npc) return '?';
        if (s === 'active' && q.goal.kind === 'talk') {
            const i = q.goal.to.indexOf(npc);
            if (i >= 0 && !save.quests[q.id]!.got.includes(i)) return '?';
        }
        if (q.giver === npc && s === 'available') mark = '!';
    }
    return mark;
}

/** The quests a person has to talk about now: those to hand in first, then those to take. */
export function questsAt(npc: NpcId, save: Save, now: number, cells = 1): { q: Quest; s: QuestStatus }[] {
    const order: Record<QuestStatus, number> = { ready: 0, available: 1, active: 2, resting: 3, done: 4, locked: 5 };
    return QUESTS.filter((q) => q.giver === npc)
        .map((q) => ({ q, s: statusOf(q, save, now, cells) }))
        .filter((e) => e.s === 'ready' || e.s === 'available' || e.s === 'active')
        .sort((a, b) => order[a.s] - order[b.s]);
}

/** Takes quest `q`: under way from now. */
export function take(save: Save, q: Quest, now: number): Save {
    const old = save.quests[q.id];
    return { ...save, quests: { ...save.quests, [q.id]: { s: 'active', got: [], at: now, doneAt: old?.doneAt, times: old?.times } } };
}

/** Counts spot or cell `i` of quest `q` as done (once). Not while its snag is in the way; the spot
 *  that gets it far enough brings the snag on (twists.ts). `cells`: the pitch's (mow.ts). */
export function mark(save: Save, q: Quest, i: number, cells = 1): Save {
    const rec = save.quests[q.id];
    if (rec?.s !== 'active' || rec.got.includes(i) || stepOf(q, rec)) return save;
    const next: QuestRec = { ...rec, got: [...rec.got, i] };
    const tw = twistOf(q.id);
    if (tw && next.tw == null) {
        const t = tally(q, next, cells);
        if (t.got < t.need && t.got >= Math.max(1, Math.round(tw.after * t.need))) { next.tw = 0; next.tg = []; }
    }
    return { ...save, quests: { ...save.quests, [q.id]: next } };
}

/** The step of quest `q`'s snag under way, if it is in the way now. */
export function stepOf(q: Quest, rec: QuestRec | undefined): Step | undefined {
    if (rec?.s !== 'active' || rec.tw == null) return undefined;
    return twistOf(q.id)?.steps[rec.tw];
}

/** Has quest `q` just run into its snag (the step is the first and nothing of it is done)? */
export const snagStarted = (before: Save, after: Save, q: Quest) => before.quests[q.id]?.tw == null && after.quests[q.id]?.tw === 0;

/** The step under way is done: on to the next, or the snag is put right. */
export function advance(save: Save, q: Quest): Save {
    const rec = save.quests[q.id];
    if (!stepOf(q, rec)) return save;
    return { ...save, quests: { ...save.quests, [q.id]: { ...rec!, tw: rec!.tw! + 1, tg: [] } } };
}

/** Spot `i` of a `use` step done; the step is done once all are. */
export function useSpot(save: Save, q: Quest, i: number): Save {
    const rec = save.quests[q.id], st = stepOf(q, rec);
    if (st?.k !== 'use' || rec!.tg?.includes(i)) return save;
    const tg = [...(rec!.tg ?? []), i];
    const next = { ...save, quests: { ...save.quests, [q.id]: { ...rec!, tg } } };
    return tg.length >= st.at.length ? advance(next, q) : next;
}

/** What the tracker says quest `q` wants now. */
export function taskLine(q: Quest, rec: QuestRec | undefined, cells = 1, name: (id: NpcId) => string = (id) => id): string {
    const st = stepOf(q, rec);
    if (st) return st.k === 'use' && st.at.length > 1 ? `${st.task} ${rec!.tg?.length ?? 0}/${st.at.length}` : st.task;
    const t = tally(q, rec, cells);
    return t.got >= t.need ? `Lämna in hos ${name(q.giver)}` : `${q.task} ${t.got}/${t.need}`;
}

/** Hands quest `q` in: done, with its XP and coins (and the quick coins when it was quick). */
export function handIn(save: Save, q: Quest, now: number): { save: Save; xp: number; coins: number } {
    const rec = save.quests[q.id]!;
    const quick = q.quick && now - rec.at <= q.quick.s * 1000 ? q.quick.coins : 0;
    const got = save.snack ? q.xp * 2 : q.xp;
    const next: Save = {
        ...save, xp: save.xp + got, coins: save.coins + q.coins + quick, snack: false,
        quests: { ...save.quests, [q.id]: { s: 'done', got: [], at: rec.at, doneAt: now, times: (rec.times ?? 0) + 1 } },
    };
    return { save: next, xp: got, coins: q.coins + quick };
}

/** Gives a quest up: as if never taken (a quest done before stays done). */
export function drop(save: Save, q: Quest): Save {
    const rec = save.quests[q.id];
    if (rec?.s !== 'active') return save;
    const quests = { ...save.quests };
    if (rec.doneAt) quests[q.id] = { s: 'done', got: [], at: rec.at, doneAt: rec.doneAt, times: rec.times };
    else delete quests[q.id];
    return { ...save, quests };
}

/** The quests under way, for the tracker. */
export const activeQuests = (save: Save) => QUESTS.filter((q) => save.quests[q.id]?.s === 'active');
