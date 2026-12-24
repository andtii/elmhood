// The season by date, as Älmhult's nature keeps it: leaves out in May, yellow in October, gone by
// mid-November; grey-brown grass in winter. Pure, tested. Set once a day into uniforms the plants
// and the ground read (materials.ts).

export type Season = {
    /** how many leaves the trees have, 0 bare .. 1 full (tree by tree) */
    leaves: number;
    /** how far into autumn colours, 0..1 */
    autumn: number;
    /** the light green of new leaves, 0..1 */
    fresh: number;
    /** how dull the grass is, 0 summer .. 1 late winter */
    dull: number;
};

const DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];

/** Day of the year, 1..366, of a YYYY-MM-DD. */
export const dayOfYear = (date: string) => (DAYS[Number(date.slice(5, 7)) - 1] ?? 0) + Number(date.slice(8, 10));

/** The month (1..12) a day of the year is in. */
export const monthOf = (day: number) => DAYS.filter((d) => d < day).length;
/** The months somebody may sit out in a garden, if the day is warm enough (townsfolk/yardwork.ts), and its parasol isn't furled (world/gardens/models.ts). */
export const sitsOut = (month: number) => month >= 4 && month <= 9;

/** Do the snow stakes stand along the country roads (world/light/roadLook.ts)? From 1 November to 15 April, whether snow lies or not. */
export const stakesOut = (date: string) => { const d = dayOfYear(date); return d >= 305 || d <= 105; };

/** 0 before `a`, 1 after `b`. */
const ramp = (v: number, a: number, b: number) => Math.max(0, Math.min(1, (v - a) / (b - a)));

export function seasonOf(date: string): Season {
    const d = dayOfYear(date);
    const out = ramp(d, 116, 138);                          // 26 April .. 18 May
    return {
        leaves: out * (1 - ramp(d, 284, 320)),              // 11 October .. 16 November
        autumn: d < 200 ? 0 : ramp(d, 260, 292),            // 17 September .. 19 October
        fresh: d < 200 ? 1 - ramp(d, 138, 168) : 0,         // until mid-June
        dull: d < 180 ? 1 - ramp(d, 95, 135) : ramp(d, 285, 345) * 0.85,
    };
}
