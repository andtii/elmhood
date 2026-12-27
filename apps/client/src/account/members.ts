// Members only (packages/protocol/src/members.ts): where accounts can be made, talking, writing in a
// chat, the top lists, the wardrobe, friends, the wish board's dots and blocking, muting and reporting
// (safety/) are for members. A guest who tries one of them is shown the account panel, headed by
// what they tried, with what an account gives and the way to make one. The server and the Worker
// refuse it all the same.
import { signal } from 'sigx';
import type { AccountInfo } from '@elmhood/protocol';
import { openPanel } from '../hud/panels.ts';
import { account } from './store.ts';

/** What a guest tried that is for members. */
export type MembersOnly = 'voice' | 'chat' | 'top' | 'look' | 'friends' | 'dots' | 'invite' | 'notes' | 'tag' | 'block' | 'mute' | 'report';

/** What an account gives, in the order the panel and the title screen list it. */
export const PERKS: { icon: string; what: string; more: string }[] = [
    { icon: '💬', what: 'Chatta och prata', more: 'med andra, i text och i röstchatten' },
    { icon: '🏆', what: 'Kom med på topplistorna', more: 'i arkaden, bowlingen och basketen' },
    { icon: '👋', what: 'Ha vänner', more: 'se var de är, gå dit och bjud in dem till spel' },
    { icon: '🎨', what: 'Klä din figur', more: 'precis som du vill' },
    { icon: '🔴', what: 'Sätt upp lappar och prickar', more: 'på Idéväggen och önskeväggen, och gör taggar på graffitiväggen' },
    { icon: '🪪', what: 'Var samma du överallt', more: 'namnet är bara ditt, och figuren följer med till alla dina enheter' },
];

/** The panel's heading for what was tried. */
export const WHY: Record<MembersOnly, string> = {
    voice: 'Röstchatten är för medlemmar',
    chat: 'Chatten är för medlemmar',
    top: 'Topplistan är för medlemmar',
    look: 'Att klä din figur är för medlemmar',
    friends: 'Vänner är för medlemmar',
    dots: 'Prickarna är för medlemmar',
    invite: 'Att bjuda in vänner är för medlemmar',
    notes: 'Idéväggen är för medlemmar',
    tag: 'Graffitiväggen är för medlemmar',
    block: 'Att blockera är för medlemmar',
    mute: 'Att tysta någon är för medlemmar',
    report: 'Att anmäla är för medlemmar',
};

/** What a guest is told on the title screen, beside "Spela som gäst". */
export const GUEST_NOTE = 'Som gäst kan du gå runt, spela och läsa chatten. För att chatta, prata och komma med på topplistor behöver du ett konto.';

/** Is this a guest where members-only holds (pure)? Never where nobody can make an account. */
export const heldBack = (info: AccountInfo | null): boolean => !!info?.can.members && info.kind !== 'account';

/** This player is a guest where members-only holds. */
export const isHeldBack = () => heldBack(account.info);

/** Is this an admin (pure)? Never where it isn't known. */
export const isAdmin = (info: AccountInfo | null): boolean => info?.role === 'admin';

/** May this player fly (pure)? Only an admin, wherever there are accounts; with none at all (a dev
 *  server without JOIN_KEY) anybody, as before. The owner's decision, 2026-12-21. */
export const canFly = (info: AccountInfo | null): boolean => !info || isAdmin(info);

/** May this player fly now? */
export const mayFly = () => canFly(account.info);

/** May a call go to a player who is (or isn't) a guest? Not where voice is for members. */
export const mayTalkTo = (guest: boolean) => !(guest && !!account.info?.can.members);

/** What the guest last tried: the account panel's heading ('' for none, from "Bli medlem"). */
export const members = signal({ why: '' as MembersOnly | '' });

/** Opens the account panel for a guest who tried `why` (or chose to become a member). */
export function askToJoin(why: MembersOnly | '' = '') {
    // open first: a closed panel forgets the reason as it draws (Account.tsx)
    openPanel('account');
    members.why = why;
}

/** True, and the panel opened, when a guest may not do `why`: `if (stopGuest('voice')) return;`. */
export function stopGuest(why: MembersOnly): boolean {
    if (!isHeldBack()) return false;
    askToJoin(why);
    return true;
}
