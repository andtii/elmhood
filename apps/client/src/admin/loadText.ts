// Load tests in Swedish (pure, tested).
import { MOST } from '@elmhood/load';
import { decimals } from './serverText.ts';

/** How fast the test's players come: so many a minute, 0: as good as at once. */
export const PACES: [perMinute: number, label: string][] = [[10, '10 i minuten'], [30, '30 i minuten'], [0, 'Alla på en gång']];
/** Seconds from the first to the last. */
export const arriveOf = (players: number, pace: number) => (pace ? Math.round(Math.max(0, players - 1) / pace * 60) : Math.min(5, players));

/** 75 s is "1:15". */
export const clockOf = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What it sends and costs, before what the plan includes. */
export function costText(c: { gigabytes: number; dollars: number }): string {
    const gb = c.gigabytes < 0.1 ? 'mindre än 0,1 GB' : `högst ungefär ${decimals(c.gigabytes)} GB`;
    const d = Math.ceil(c.dollars * 100);
    return `Servern skickar ${gb}. Det kostar ${d <= 1 ? 'mindre än en cent' : `högst ${d} cent (amerikanska)`}.${c.gigabytes >= MOST.gigabytes ? ` Testet stannar när det har skickat ${MOST.gigabytes} GB.` : ''}`;
}
