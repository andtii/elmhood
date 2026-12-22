// The Swedish names of the months and the weekdays, and the "20 juni" written from them: one list for the billboard, the news
// history and the mushroom stall (pure, tested in months.test.ts).
export const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december'] as const;
/** From Sunday, as `getUTCDay` counts. */
export const DAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'] as const;

/** "20 juni", from the month (1..12) and the day. */
export const dayMonth = (month: number, day: number) => `${day} ${MONTHS[month - 1]}`;

/** "20 juni", from "MM-DD" or "YYYY-MM-DD". */
export function dayMonthOf(date: string): string {
    const p = date.split('-').map(Number);
    return dayMonth(p[p.length - 2]!, p[p.length - 1]!);
}
