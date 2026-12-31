// Signing in (/api/account/*): the paths and messages the page and the Worker share. The Worker's
// side is signin.ts, which the page doesn't import (it brings the passkey library with it).
// Design: docs/design/sign-in.md.
import type { JoinReply, Role } from './accounts.ts';
import type { PlayerKind } from './jointoken.ts';

export const ACCOUNT_PATH = '/api/account';
/** Google sends the player back here: the redirect URI to register with Google. */
export const GOOGLE_CALLBACK_PATH = `${ACCOUNT_PATH}/google/callback`;
/** The privacy page (privacy.ts), answered by the Worker. */
export const PRIVACY_PATH = '/integritet';

/** How many digits a mailed code has, and how long it is good for (s). */
export const CODE_DIGITS = 6;
export const CODE_SECONDS = 600;

/** A way to sign in to an account. `id` is only for its owner (removing it). */
export type SignInMethod = { id: string; type: 'email' | 'google' | 'passkey'; label: string; created: number };

/** GET /api/account: who this browser is, and what it can sign in with. */
export type AccountInfo = {
    /** 'none': no session yet (nobody has walked in from this browser) */
    kind: PlayerKind | 'none';
    /** moderators and admins get a way to the admin page */
    role: Role;
    /** the animal only they may have along (look.ts, GIVEN_PETS), or '' */
    pet?: string;
    name: string;
    methods: SignInMethod[];
    /** what this server has set up; all false: signing in is off. `members`: talking, writing in a
     *  chat, the top lists and the wardrobe are for accounts (members.ts) */
    can: { email: boolean; google: boolean; passkey: boolean; members?: boolean };
};

/** After signing in: the same reply as POST /api/join, for `hello`. `created`: the account is new. */
export type SignInReply = JoinReply & { created: boolean };

/** POST /email: what to hand the code in with, and where it went. `several`: not the only one sent. */
export type CodeSent = { flow: string; email: string; several: boolean };

/** POST /code when the code is right but the address is new here: pick a name, and POST /new {flow: pick, name, look}. */
export type SignInNew = { pick: string };

/** Every refusal: `error` in Swedish. `code`: what the page can do about it.
 *  reauth: sign in again first (the last time was too long ago for this change);
 *  no-account: nobody has signed up that way, and there is no guest here to make an account of;
 *  taken: that address, Google account or passkey belongs to another account;
 *  again: it took too long to pick a name: from the start. */
export type AccountError = { error: string; code?: 'reauth' | 'no-account' | 'taken' | 'again' };
