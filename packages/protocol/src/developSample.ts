// A GitHub in memory for the develop board in dev without DEVELOP_GITHUB_TOKEN (apps/client/vite.config.ts):
// a handful of made-up issues that can be moved, typed and commented on until the dev server stops.
import type { GhComment, GhIssueRow, GhPullRow, GitHub } from './develop.ts';

const day = (d: number) => new Date(Date.UTC(2026, 11, d, 9)).toISOString();

export function sampleGitHub(): GitHub {
    const repo = 'andtii/elmhood';
    const at = (n: number, title: string, body: string, labels: string[] = [], state = 'open', d = n % 20 + 1): GhIssueRow => ({
        number: n, title, body, state, labels, html_url: `https://github.com/${repo}/issues/${n}`, created_at: day(d), updated_at: day(d + 1),
    });
    const rows: GhIssueRow[] = [
        at(901, 'Liatorp Adventures', 'Ett äventyr i Liatorp med quests och nivåer.\n\n### Klart när\n\n- [x] ICA-gurkor\n- [ ] Gräsklippning\n- [ ] Butiken\n\n### Mappar\n\n- `apps/client/src/adventure/`', ['epic']),
        at(910, 'Operational excellence', 'Spelet ska vara snabbt, stabilt och lätt att släppa.\n\n### Klart när\n\n- [ ] Inga fel i konsolen\n- [ ] 60 fps på en vanlig mobil\n- [ ] Grönt CI på main', ['epic']),
        at(902, 'ICA behöver hjälp att plocka gurkor', 'Del av #901\n\nEn quest där man plockar gurkor.'),
        at(903, 'Klipp gräset på fotbollsplanen', 'Del av #901', ['pågår']),
        at(904, 'Tåget stannar inte vid perrongen', 'Del av #910\n\nÖresundståget kör förbi utan att stanna. Det fungerar inte sedan i går.'),
        at(905, 'Knappen för chatt syns inte på mobilen', 'På iPhone 15 i stående läge syns inte knappen.'),
        at(906, 'Lapp: Fler träd i parken', '— **Elsa** på anslagstavlan', ['anslagstavlan']),
        at(907, 'Kyrkans tak har fel färg', 'Taket ska vara grönt.', ['bug']),
        at(908, 'Svamp i skogarna', 'Man ska kunna hitta svamp.', [], 'closed'),
        at(909, 'Radio i bilen', 'Musik när man kör.', ['story']),
    ];
    const pr = (number: number, title: string, body: string, ref: string, draft = false): GhPullRow => ({ number, title, body, html_url: `https://github.com/${repo}/pull/${number}`, draft, head: { ref, sha: `sha${number}` } });
    const pulls: GhPullRow[] = [
        pr(950, 'Gurkor till ICA', 'Önskan: #902', 'core/liatorp'),
        pr(951, 'Snabbare start på mobilen', 'Del av #910\n\nLaddar färre rutor först.', 'core/perf'),
        pr(952, 'Liatorp: en ny quest vid kyrkan', 'En quest till.', 'core/adventure', true),
        pr(953, 'Bänkar vid torget', 'Två bänkar till.', 'tile/+0_+0'),
    ];
    const prFiles: Record<number, string[]> = { 952: ['apps/client/src/adventure/church.ts', 'apps/client/src/adventure/quests.ts'], 953: ['town/tiles/+0_+0/tile.tsx'] };
    const comments = new Map<number, GhComment[]>([[904, [{ user: { login: 'elsa' }, created_at: day(6), body: 'Samma här!' }]]]);
    const find = (n: number) => rows.find((i) => i.number === n) ?? null;
    return {
        repo,
        issues: async (most) => [...rows].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, most).map((i) => ({ ...i, labels: [...i.labels] })),
        canWrite: true,
        files: async (n) => prFiles[n] ?? [],
        pulls: async () => pulls,
        // GitHub answers for a pull request's number too, as an issue that is one
        issue: async (n) => {
            const i = find(n), p = pulls.find((x) => x.number === n);
            if (i) return { ...i, labels: [...i.labels] };
            return p ? { number: n, title: p.title, state: 'open', body: p.body, html_url: p.html_url, created_at: day(3), updated_at: day(1), labels: [], pull_request: {} } : null;
        },
        comments: async (n) => comments.get(n) ?? [],
        async labels(n, add, remove) {
            const i = find(n)!;
            i.labels = [...i.labels.filter((l) => !remove.includes(typeof l === 'string' ? l : l.name ?? '')), ...add];
            i.updated_at = new Date().toISOString();
        },
        async setOpen(n, open) { find(n)!.state = open ? 'open' : 'closed'; },
        async create(title, body, labels) {
            const n = Math.max(...rows.map((i) => i.number)) + 1;
            const now = new Date().toISOString();
            rows.push({ ...at(n, title, body, labels), created_at: now, updated_at: now });
            return n;
        },
        labelled: async (label) => rows.filter((i) => i.labels.some((l) => (typeof l === 'string' ? l : l.name) === label)),
        async setBody(n, body) { const i = find(n)!; i.body = body; i.updated_at = new Date().toISOString(); },
        async comment(n, text) { comments.set(n, [...comments.get(n) ?? [], { user: { login: 'elmhood-develop' }, created_at: new Date().toISOString(), body: text }]); },
    };
}
