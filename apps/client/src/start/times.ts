// How long it took to get into the game, step by step, for the performance overlay's report (meter/meter.ts): on this
// device only, and only when somebody copies it. Each step counts the first time it comes. Pure but for the clock.

import { started, stepped } from './trace.ts';

const STEPS = {
    title: 'titeln', press: 'Spela', file: 'spelets fil', picture: 'första bilden', data: 'rutan hämtad', worked: 'rutan uträknad',
    built: 'byggd', solid: 'fast', shaders: 'shaders klara', stands: 'på marken',
} as const;
export type Step = keyof typeof STEPS;

/** ms since the page was opened */
const at = new Map<Step, number>();
/** what the page had fetched over the network when one stood (MB; not its workers' own; 0 when all was here) */
let fetched = 0;
performance.setResourceTimingBufferSize?.(1000);   // (250 files is all it remembers else, and that is about where one stands)
const fetchedMB = () => (performance.getEntriesByType('resource') as PerformanceResourceTiming[]).reduce((t, r) => t + (r.transferSize || 0), 0) / 1e6;

/** `step` has come. */
export function reached(step: Step, now = performance.now()): void {
    if (at.has(step)) return;
    at.set(step, now);
    // (where the start was, should the page die: trace.ts. A title screen may stand for hours)
    if (step === 'stands') started(); else if (!at.has('stands')) stepped(STEPS[step], step === 'title');
    if (step === 'stands') fetched = fetchedMB();
}

/** "Spela" is pressed: the last press counts (a name may be refused), but none after one has stood in town. */
export function pressed(now = performance.now()): void { if (!at.has('stands')) { at.set('press', now); stepped(STEPS.press); } }

const s = (ms: number) => (ms / 1000).toFixed(2);

/** The start in one line: the title since the page was opened, the rest since "Spela". Empty before anybody is in. */
export function startLine(): string {
    const press = at.get('press');
    if (press === undefined) return '';
    const rest = (Object.keys(STEPS) as Step[]).filter((k) => k !== 'title' && k !== 'press' && at.has(k)).sort((a, b) => at.get(a)! - at.get(b)!);
    return `start (s efter Spela): ${rest.map((k) => `${STEPS[k]} ${s(at.get(k)! - press)}`).join(', ') || '-'}; `
        + `${at.has('title') ? `titeln ${s(at.get('title')!)} s efter att sidan öppnats, ` : ''}Spela ${s(press)} s; hämtat ${fetched.toFixed(1)} MB till dess`;
}
