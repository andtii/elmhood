// Hälsningstavlan's address, limits and shapes (greeting.ts is the API): apart, so the game, which
// only reads today's greeting, loads nothing else of it (as reportTypes.ts is for report.ts).

export const GREETING_PATH = '/api/greeting';

export const GREETING = {
    /** a JPEG this large at most; the page scales a photo down to `longSide` first */
    maxBytes: 3 * 1024 * 1024,
    longSide: 1600,
    maxTitle: 40, maxBig: 12, maxNames: 40, maxBanner: 60,
    /** this many days ahead at most */
    aheadDays: 400,
} as const;

/** What an admin writes. */
export type GreetingText = {
    /** "Grattis på bröllopsdagen" */
    title: string;
    /** the big middle line, "37 år" */
    big: string;
    /** "Anna & Erik" */
    names: string;
    /** what the planes' banners say; empty: no planes */
    banner: string;
    fireworks: boolean;
};
export type Greeting = GreetingText & {
    /** its day, YYYY-MM-DD, Swedish time */
    day: string;
    /** whether it has a photo, and a number that changes with it (for the address, so a new photo isn't cached) */
    photo: boolean; v: number;
    by: string;
    /** ms since epoch, last changed */
    at: number;
};

/** What everybody gets: no word of who wrote it or when. */
export type ShownGreeting = Omit<Greeting, 'by' | 'at'>;
