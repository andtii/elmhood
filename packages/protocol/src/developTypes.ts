// The develop board (the admin page's tab Dev, /admin/#dev, for admins): the project's GitHub issues as a board. What the page and
// /api/develop say to each other; the rules are in develop.ts. Design: docs/design/develop.md.

export const DEVELOP_PATH = '/api/develop';

/** What kind of work an issue is: a bug, a story (something new or better), or an epic (a larger
 *  piece of work, made of other issues). */
export type WorkType = 'bug' | 'story' | 'epic';
export const WORK_TYPES: WorkType[] = ['epic', 'story', 'bug'];
export const WORK_TYPE_NAMES: Record<WorkType, string> = { epic: 'Epic', story: 'Story', bug: 'Bugg' };

/** Where on the board: not started, being worked on, done. */
export type Status = 'backlog' | 'progress' | 'done';
export const STATUSES: Status[] = ['backlog', 'progress', 'done'];
export const STATUS_NAMES: Record<Status, string> = { backlog: 'Backlog', progress: 'Pågår', done: 'Klart' };

/** What part of the game an issue is about, from its words. */
export type Category = 'varld' | 'spel' | 'trafik' | 'natur' | 'ljud' | 'figurer' | 'mobil' | 'konto' | 'ovrigt';
export const CATEGORY_NAMES: Record<Category, string> = {
    varld: 'Världen och husen', spel: 'Spel och lekar', trafik: 'Tåg, bussar och bilar', natur: 'Natur och djur',
    ljud: 'Ljud och musik', figurer: 'Figurer och kläder', mobil: 'Mobil och kontroller', konto: 'Konton och chatt', ovrigt: 'Övrigt',
};

/** One issue on the board. */
/** An admin, as the board shows them. */
export type Admin = { pid: string; name: string };

export type Card = {
    n: number;
    title: string;
    type: WorkType;
    /** the type came from a label (else it is a guess from the words) */
    typeSet: boolean;
    category: Category;
    status: Status;
    /** the epic it is a part of ("Del av #12" / "Önskat i #12" in its text) */
    of?: number;
    /** its checklist (`- [ ]` lines), when it has one: how many of how many are ticked */
    checks?: { done: number; total: number };
    /** a note from the game's notice board */
    note: boolean;
    /** a Claude session was started on it (the label `claude`) */
    claude: boolean;
    /** open pull requests that name it */
    pulls: number[];
    /** the admin it is assigned to on this board (not GitHub's assignees) */
    to?: Admin;
    url: string;
    /** when it was opened, last changed (ms) */
    at: number;
    updated: number;
};

export type DevelopView = {
    me: Admin;
    /** every account with the role admin: whom an issue can be assigned to */
    admins: Admin[];
    /** an assigned admin with an e-mail address gets a mail (the Worker can send mail) */
    mail: boolean;
    repo: string;
    cards: Card[];
    /** a Claude session can be started from here (the routine's secrets are set) */
    claude: boolean;
    /** GitHub could not be asked: why */
    error?: string;
};

/** One issue opened: its text and its comments (newest last). */
export type IssueView = { n: number; body: string; comments: { by: string; at: number; text: string }[] };

/** A Claude session started: where to follow it. */
export type ClaudeStarted = { ok: true; url: string };

/** An issue assigned to the player who asks, that they haven't marked as seen: the game shows it. */
export type Task = { n: number; title: string; by: string; at: number };
/** GET /api/develop/mine: for any signed-in player (empty for those who aren't admins). */
export type MyTasks = { tasks: Task[] };

/** The most a new issue's title, text and checklist may hold (characters, lines). */
export const NEW_ISSUE = { title: 120, text: 8000, checks: 60, check: 200 };

/** A line of a checklist: `- [ ] Gör så` or `- [x] Gjort`. */
const CHECK_LINE = /^(\s*[-*] \[)([ xX])(\]\s+)(.*)$/;

/** The checklist in an issue's text, in order. */
export function checklistOf(body: string): { text: string; done: boolean }[] {
    const out: { text: string; done: boolean }[] = [];
    for (const line of body.split('\n')) {
        const m = CHECK_LINE.exec(line);
        if (m) out.push({ text: m[4].trim(), done: m[2] !== ' ' });
    }
    return out;
}

/** An issue's text without its checklist (and its heading "Klart när") and without the line that ties it to an epic. */
export function textOf(body: string): string {
    return body.split('\n').filter((l) => !CHECK_LINE.test(l) && !/^\s*Del av #\d+\s*$/i.test(l) && !/^#{1,6}\s*Klart när\s*$/i.test(l)).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Tick or untick the `i`th line of the checklist; the text unchanged when there is none. */
export function withCheck(body: string, i: number, done: boolean): string {
    let k = -1;
    return body.split('\n').map((line) => {
        const m = CHECK_LINE.exec(line);
        if (!m || ++k !== i) return line;
        return `${m[1]}${done ? 'x' : ' '}${m[3]}${m[4]}`;
    }).join('\n');
}

/** The text tied to epic #n (null: to none): a line "Del av #n" first, any earlier one gone. */
export function withEpic(body: string, n: number | null): string {
    const rest = body.split('\n').filter((l) => !/^\s*Del av #\d+\s*$/i.test(l)).join('\n').replace(/^\n+/, '');
    return n === null ? rest : `Del av #${n}\n\n${rest}`.trimEnd();
}

/** A new issue's text: what it is, its checklist (a plan, or what done means), its epic. */
export function newIssueText(text: string, checks: string[], epic: number | null): string {
    const list = checks.map((c) => c.replace(/\s+/g, ' ').trim()).filter(Boolean).map((c) => `- [ ] ${c}`);
    const body = [text.trim(), list.length ? `### Klart när\n\n${list.join('\n')}` : ''].filter(Boolean).join('\n\n');
    return withEpic(body, epic);
}
