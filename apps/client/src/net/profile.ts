// The player's profile: PUT /api/profile with a new look (packages/protocol/src/accounts.ts), then
// the fresh token to the game server (`look` message), so everyone sees the new figure at once.
// And a new name, which accounts change here and nowhere else.
// Without accounts (dev without a key) the look code goes to the server as it is.
import { PROFILE_PATH, encodeLook, type CharacterLook } from '@elmhood/protocol';
import { sendMessage } from './net.ts';
import { callApi, type Joined } from './join.ts';
import { setLookUnsaved } from '../kuller/look.ts';
import { hud } from '../state.ts';
import { save } from '../storage.ts';

/** Stores `look` (a look code) in the profile; a fresh token, or why not. */
export function putProfile(look: string): Promise<Joined> {
    return callApi(PROFILE_PATH, 'PUT', { look });
}

/** The wardrobe closed with `look`: keep it in the profile and show it to everyone now. If the
 *  profile can't be reached now, the next connect sends it (net.ts, `lookUnsaved`). */
export async function saveProfileLook(look: CharacterLook) {
    const code = encodeLook(look);
    setLookUnsaved(true);
    const j = await putProfile(code);
    if (j.kind !== 'later') setLookUnsaved(false);
    if (j.kind === 'token') sendMessage({ type: 'look', token: j.token });
    else if (j.kind === 'off') sendMessage({ type: 'look', look: code });
    else console.warn(`profile: ${j.error}; the new look goes out on the next connect`);
}

/** Another name for the player, in the profile and for everyone in town; '' or why not. */
export async function saveProfileName(name: string): Promise<string> {
    const j = await callApi(PROFILE_PATH, 'PUT', { name });
    if (j.kind !== 'token') return j.kind === 'refused' ? j.error : 'Det gick inte att byta namn just nu. Försök igen om en stund.';
    hud.name = hud.onlineName = j.name;
    save('elmhood:name', j.name);
    sendMessage({ type: 'look', token: j.token });
    return '';
}
