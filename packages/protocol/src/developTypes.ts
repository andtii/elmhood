// The develop page (/develop/, for admins): the project's GitHub issues as a board. What the page and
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
