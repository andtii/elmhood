// Who may write greetings (greeting.ts): admins, signed in with a passkey as for /api/admin
// (admin.ts `staffOf`). Apart from greeting.ts, so the game doesn't load the accounts' code.
import { staffOf } from './admin.ts';
import type { AccountStore } from './signin.ts';
import { refuse, type GreetingAdmin } from './greeting.ts';

/** An admin's name, or the refusal. `now` in ms. */
export const greetingAdmin = (store: Pick<AccountStore, 'session'>): GreetingAdmin => async (req, now) => {
    const s = await staffOf(req, store, Math.floor(now / 1000));
    if (s instanceof Response) return s;
    return s.me.role === 'admin' ? s.me.name : refuse('Hälsningstavlan är bara för admins.', 403);
};
