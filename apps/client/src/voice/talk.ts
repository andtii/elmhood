// With whom we talk now (the rule: whom.ts), for the mesh, the loudness and the HUD. The mic stays one switch
// (mic.ts), which going into a game or out of it never turns: one whose mic is on is told who hears them.
import { signal } from 'sigx';
import { call, inCall } from '../friends/calls.ts';
import { myGame, play } from '../games/state.ts';
import { remotes } from '../net/net.ts';
import { isHeldBack, mayTalkTo } from '../account/members.ts';
import { isBlockedId } from '../safety/store.ts';
import { say } from '../hud/say.ts';
import { voiceHud } from './mic.ts';
import { inGame, playersOf, whomTo, type Whom } from './whom.ts';

export const talk = signal({
    to: 'near' as Whom,
    /** how many we are connected to there */
    n: 0,
    /** we are both in a call and in a game: `switchTalk` goes from the one to the other */
    choice: false,
});

/** Whom we talk with, wherever they are, when it is a call or a game; empty when it is those near. */
export const group = new Set<number>();
/** Those who are in some game, and so not to be called by one who stands near. */
export const playing = new Set<number>();

const TOLD: Record<Whom, string> = { call: 'Du pratar nu med samtalet', game: 'Du pratar nu med spelet', near: 'Du pratar nu med dem som står nära' };

let wants: 'call' | 'game' = 'call';
export function switchTalk() {
    if (!talk.choice) return;
    wants = talk.to === 'call' ? 'game' : 'call';
    decide();
}

/** Works out with whom we talk now. */
export function decide(): Whom {
    const g = myGame(), { to, choice } = whomTo(call.id >= 0, !!g, wants);
    if (!choice) wants = 'call';
    if (to === 'near') { group.clear(); playersOf(play.games, playing); } else {
        if (to === 'call') { group.clear(); for (const id of inCall) group.add(id); } else inGame(g!, play.myId, group);
        // (a guest neither calls nor is called; a call is between accounts)
        const shut = to === 'game' && isHeldBack();
        for (const id of group) if (shut || isBlockedId(id) || (to === 'game' && remotes.has(id) && !mayTalkTo(remotes.get(id)!.guest))) group.delete(id);
    }
    if (talk.choice !== choice) talk.choice = choice;
    if (talk.to !== to) {
        talk.to = to;
        if (voiceHud.on) say(TOLD[to]);
    }
    return to;
}
