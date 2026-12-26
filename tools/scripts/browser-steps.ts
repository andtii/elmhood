// Which of the browser check's steps a change needs (AGENTS.md section 17): changed paths in, steps
// out (pure, tested). One table, RULES: the first line that knows a path decides for it, and a path
// no line knows runs everything. So a new feature is checked by all until it has a line here.

/** Every step of browser-check.ts, in the order it runs them. */
export const STEPS = [
    'pages', 'load', 'sky', 'context', 'desktop', 'walk', 'pad', 'solid', 'hud', 'players', 'identity', 'chat', 'props', 'cars', 'bike', 'radio', 'folk', 'map', 'online', 'match',
    'ambience', 'mic', 'places', 'crossing', 'events', 'history', 'lobby', 'arcade', 'bus', 'version', 'resume', 'restart',
] as const;
export type Step = (typeof STEPS)[number];

/** Run whatever has changed: the site answers and the game starts, joins and draws. */
export const BASE: readonly Step[] = ['pages', 'load'];

/** The jobs CI runs side by side (ci.yml), each with its own build, server and browsers: every step in one
 *  of them (the arcade in two), about as long each (the seconds CI took are in the pull request that made them). */
export const PARTS: readonly (readonly Step[])[] = [
    // the desktop page, which draws the town
    ['pages', 'load', 'sky', 'context', 'desktop'],
    // two players near the square
    ['walk', 'pad', 'solid', 'players', 'identity', 'chat', 'props', 'cars', 'bike', 'radio', 'folk', 'map', 'online', 'match', 'ambience', 'mic'],
    // (history here: a cabinet's pull request has news too, and so needs no third job)
    ['history', 'arcade', 'resume', 'restart'],
    // the phone's page; a second one at the crossing, which waits for its train beside all the rest; and MOVED
    ['hud', 'events', 'places', 'crossing', 'lobby', 'bus', 'version'],
];
/** When every cabinet is opened, these (the slowest to load) are opened by another part than the
 *  rest: one that has a page with a touch screen open anyway (part 1's would be made for them alone, some 15 s), as many as make the parts about as long. A change to a few cabinets has them all in the arcade's own part: a job more would take longer. */
export const MOVED: readonly { part: number; games: readonly string[] }[] = [{ part: 4, games: ['anga', 'platta', 'luftpuck'] }];

/** What is to run: the steps, and the games whose cabinets the arcade step opens (null: every one, but those in `not`). */
export type Todo = { steps: Step[]; cabinets: string[] | null; not?: string[] };

/** Of `all`, what part `n` ("1".."4") runs. */
export function partOf(all: { steps: readonly Step[]; cabinets: string[] | null }, n: string): Todo {
    const part = PARTS[Number(n) - 1];
    if (!part) throw new Error(`no part "${n}": 1..${PARTS.length}`);
    const split = all.steps.includes('arcade') && !all.cabinets, moved = split && MOVED.find((m) => m.part === Number(n));
    const steps = all.steps.filter((s) => part.includes(s) || (moved && s === 'arcade'));
    if (moved) return { steps, cabinets: [...moved.games] };
    return { steps, cabinets: all.cabinets, ...(split && part.includes('arcade') ? { not: MOVED.flatMap((m) => m.games) } : {}) };
}

const ARCADE = 'apps/client/src/arcade/';
/** Each cabinet's own files, by the games it can run (their ids), after apps/client/src/arcade/. What
 *  more than one cabinet uses is in none of them: then all are opened. */
export const CABINET_FILES: { games: readonly string[]; files: RegExp }[] = [
    { games: ['algen'], files: /^(algen\/|games\/algen)/ },
    { games: ['dart'], files: /^(dart\/|games\/dart)/ },
    { games: ['luftpuck'], files: /^(luftpuck\/|games\/(luftpuck|puckCard)\.)/ },
    { games: ['anga', 'mockeln', 'platta'], files: /^(pinball\/|games\/(flipper|pinball|pinballArt|ramp|tables|tablePreview)\.)/ },
    { games: ['ralsrusch'], files: /^(rail\/|games\/(ralsrusch|railCard)\.)/ },
    { games: ['rullboll'], files: /^(rullboll\/|games\/(rullboll|rollCard)\.)/ },
    { games: ['sparvaxel'], files: /^(sparvaxel\/|games\/sparvaxel)/ },
    { games: ['tegelkross'], files: /^(tegel\/|games\/(tegelkross|tegelCard)\.)/ },
    { games: ['vandskivan'], files: /^(depot\/|games\/(vandskivan|depotCard)\.)/ },
];

/** Files in a game's folder that the rest of the client works with too: they run everything. The test
 *  reads the imports and fails when one is missing. */
export const SHARED: readonly string[] = [
    ...['shown.ts', 'store.ts', 'top.ts'].map((f) => `arcade/${f}`),
    ...['Court.tsx', 'court.css', 'input.ts', 'kits.ts', 'moving.ts', 'session.ts', 'sides.ts', 'teamRoom.tsx'].map((f) => `court/${f}`),
    ...['GolfHud.tsx', 'course/courses.ts', 'follow.ts', 'lie.ts', 'store.ts'].map((f) => `discgolf/${f}`),
    ...['Pool.tsx', 'frame.ts', 'model.ts', 'pool.css', 'sound.ts', 'store.ts'].map((f) => `pool/${f}`),
].map((f) => `apps/client/src/${f}`);

type Rule = { files: RegExp; steps: readonly Step[] | 'all'; why: string };
export const RULES: readonly Rule[] = [
    { files: /\.test\.(ts|tsx|velt)$/, steps: [], why: 'a test, run by its own job' },
    { files: /^((AGENTS|CLAUDE|README)\.md$|docs\/)/, steps: [], why: 'only read' },
    // (vite.config.ts names the pages that are built: the test holds this line to them)
    { files: /^apps\/client\/(?!index\.|om\.)[\w-]+\.html$/, steps: [], why: "a cabinet's page in pnpm dev, not in the build" },
    { files: /^news\/[\w.-]+$/, steps: ['history'], why: 'a piece of news' },
    { files: new RegExp(`^(${SHARED.map((f) => f.replace(/[.]/g, '\\.')).join('|')})$`), steps: 'all', why: 'a file of a game that the rest of the client uses' },
    { files: /^apps\/client\/src\/arcade\//, steps: ['arcade'], why: 'the arcade' },
    { files: /^apps\/client\/src\/court\//, steps: ['match'], why: 'the games on a court' },
    { files: /^apps\/client\/src\/discgolf\//, steps: ['lobby', 'resume', 'restart'], why: 'disc golf' },
    { files: /^apps\/client\/src\/pool\//, steps: ['restart'], why: 'pool' },
];

export type Plan = {
    /** in STEPS' order */
    steps: Step[];
    /** the games whose cabinets the arcade step opens; null: every one */
    cabinets: string[] | null;
    /** what decided it, a line each, for the log */
    why: string[];
};

const everything = (why: string[]): Plan => ({ steps: [...STEPS], cabinets: null, why });

/** The steps for the files a change touches; null (git couldn't say) and none at all run everything. */
export function stepsFor(files: readonly string[] | null): Plan {
    if (!files?.length) return everything([files ? 'everything: no changed files' : 'everything: the changed files are not known']);
    const steps = new Set<Step>(BASE), games = new Set<string>(), why = new Map<string, number>(), all: string[] = [];
    let allCabinets = false;
    for (const file of new Set(files)) {
        const rule = RULES.find((r) => r.files.test(file));
        if (!rule || rule.steps === 'all') { all.push(`everything: ${file} (${rule?.why ?? 'no line in RULES knows it'})`); continue; }
        for (const s of rule.steps) steps.add(s);
        let to = rule.steps.join(', ') || 'no step';
        if (rule.steps.includes('arcade')) {
            const own = CABINET_FILES.find((c) => c.files.test(file.slice(ARCADE.length)));
            if (own) for (const g of own.games) games.add(g);
            else allCabinets = true;
            to = `arcade (${own ? own.games.join(', ') : 'every cabinet'})`;
        }
        const line = `${to}: ${rule.why}`;
        why.set(line, (why.get(line) ?? 0) + 1);
    }
    if (all.length) return everything(all.length > 8 ? [...all.slice(0, 8), `... and ${all.length - 8} more`] : all);
    return {
        steps: STEPS.filter((s) => steps.has(s)), cabinets: allCabinets || !games.size ? null : [...games].sort(),
        why: [`${BASE.join(', ')}: always`, ...[...why].map(([line, n]) => `${line} (${n} file${n > 1 ? 's' : ''})`)],
    };
}
