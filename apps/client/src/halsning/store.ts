// Today's greeting for the billboard (packages/protocol/src/greeting.ts), asked for when the game
// starts and every few minutes after, so a greeting written today shows up without a reload and one
// whose day is over goes away.
import { signal } from 'sigx';
import { GREETING_PATH, type ShownGreeting } from '../../../../packages/protocol/src/greetingTypes.ts';

const EVERY_MS = 5 * 60_000;
export const greeting = signal<{ g: ShownGreeting | null }>({ g: null });

let started = false;
export function watchGreeting(): void {
    if (started) return;
    started = true;
    const ask = async () => {
        try {
            const r = await fetch(GREETING_PATH, { cache: 'no-store' });
            if (!r.ok) return;
            const g = ((await r.json()) as { greeting: ShownGreeting | null }).greeting;
            const was = greeting.g;
            if (JSON.stringify(was) !== JSON.stringify(g)) greeting.g = g;
        } catch { /* offline: try again later */ }
    };
    void ask();
    setInterval(() => void ask(), EVERY_MS);
}
/** The address of today's photo; `v` changes with every new photo, so an old one isn't kept. */
export const photoUrl = (g: ShownGreeting) => `${GREETING_PATH}/photo?v=${g.v}`;
