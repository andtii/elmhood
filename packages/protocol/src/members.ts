// What only members (players with an account) may do, wherever an account can be made: talk (voice),
// write in a chat, get onto the arcade's top lists and dress their figure. A guest walks, plays,
// reads a chat they join and wears the figure the Worker gave them. Where nobody can make an
// account (dev mode, sign-in not set up) everybody is a guest, and nothing here is held back.
//
// Written as plain TypeScript that the Velt server compiles too (like chat.ts).

/** The `code` of a refusal for a guest, as the friends, groups and dots already answer. */
export const GUEST_CODE = 'guest';

/** Why the server and the Worker refuse a guest, in the words the page shows. */
export const VOICE_MEMBERS = 'Röstchatten är för medlemmar. Skapa ett konto för att prata.';
export const CHAT_MEMBERS = 'Chatten är för medlemmar. Skapa ett konto för att skriva.';
export const TOP_MEMBERS = 'Topplistan är för medlemmar. Skapa ett konto för att komma med.';
export const LOOK_MEMBERS = 'Att klä din figur är för medlemmar. Skapa ett konto först.';
export const TAG_MEMBERS = 'Graffitiväggen är för medlemmar. Skapa ett konto för att göra en tagg.';
export const NOTES_MEMBERS = 'Idéväggen är för medlemmar. Skapa ett konto för att sätta upp en lapp.';

/** The environment setting by which the Worker tells the game server that accounts can be made. */
export const MEMBERS_ONLY_SETTING = 'MEMBERS_ONLY';
