// A rider on Paradisfjället (apps/client/src/berget/live.ts) who has chosen to ride with the others: where they are
// on the mountain, as whole numbers with commas between, in their state (EntityState.ride). Their x, y and z in the
// town are the portal's all the while. The server only sees to it that it is such a list; the pages read it.
// Velt reads this file: plain TypeScript, no regular expressions, no module-level arrays.

/** The longest one (characters). */
export const RIDE_MAX = 160;

/** The ride as the others may have it, or '': not riding with others. */
export function playerRide(ride: string | undefined): string {
    const s = ride ?? '';
    if (s.length > RIDE_MAX) return '';
    for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (!(c >= 48 && c <= 57) && c != 44 && c != 45) return '';
    }
    return s;
}
