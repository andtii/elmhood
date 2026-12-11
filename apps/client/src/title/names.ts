// "Slumpa ett namn": a made-up name for someone who doesn't want to think of one, an adjective and
// a name that start alike ("Glada Gunnar"). All of them pass the name rules
// (packages/protocol/src/names.ts; tested in title.test.ts).

const PAIRS: Record<string, { adj: string[]; names: string[] }> = {
    B: { adj: ['Busiga', 'Blyga'], names: ['Bosse', 'Britta', 'Berit', 'Bengt'] },
    G: { adj: ['Glada', 'Gosiga'], names: ['Gunnar', 'Greta', 'Gustav', 'Gun'] },
    K: { adj: ['Kloka', 'Kvicka', 'Kaxiga'], names: ['Kalle', 'Karin', 'Klara', 'Knut'] },
    L: { adj: ['Lugna', 'Lustiga'], names: ['Lisa', 'Lasse', 'Lena', 'Ludde'] },
    M: { adj: ['Modiga', 'Mysiga'], names: ['Maja', 'Mats', 'Molly', 'Måns'] },
    P: { adj: ['Pigga', 'Prickiga'], names: ['Pelle', 'Pia', 'Putte', 'Pernilla'] },
    S: { adj: ['Snabba', 'Snälla', 'Sömniga'], names: ['Stina', 'Sven', 'Sigge', 'Saga'] },
    T: { adj: ['Tysta', 'Tokiga'], names: ['Tove', 'Tage', 'Tilda', 'Tore'] },
    V: { adj: ['Vilda', 'Vänliga'], names: ['Vera', 'Ville', 'Viggo', 'Vanja'] },
};

/** Every name it can give. */
export const FUN_NAMES: string[] = Object.values(PAIRS).flatMap((p) => p.adj.flatMap((a) => p.names.map((n) => `${a} ${n}`)));

/** A name from the list, not `not` (so a second press always changes it). */
export function funName(r: () => number = Math.random, not = ''): string {
    for (let i = 0; i < 8; i++) {
        const n = FUN_NAMES[Math.floor(r() * FUN_NAMES.length) % FUN_NAMES.length];
        if (n !== not) return n;
    }
    return FUN_NAMES.find((n) => n !== not) ?? FUN_NAMES[0];
}
