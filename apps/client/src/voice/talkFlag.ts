// The "talk" flag in the player state: while our own level meter hears us speaking, the state we
// send at TICK_HZ carries talk: true, and the server relays it in snapshots. A listener shows the
// speech bubble over a player when it hears their voice OR their state says they talk, so the
// bubble shows even when no audio reaches it (no call yet, a failed network path, a browser that
// keeps audio back, a client without voice chat).

/** The value for EntityState.talk: true while we are on air and heard speaking, else left out. */
export function talkFlag(h: { talking: boolean; speaking: boolean; muted: boolean }): true | undefined {
    return h.talking && h.speaking && !h.muted ? true : undefined;
}

/** Whether a remote player's latest state says they are speaking. */
export function stateTalks(r: { samples: { e: { talk?: boolean } }[] } | undefined): boolean {
    const s = r?.samples[r.samples.length - 1];
    return s?.e.talk === true;
}

/** Show the bubble over a remote player: heard (audio level) or flagged, and not hiding (kurragömma). */
export const showBubble = (heard: boolean, flagged: boolean, hidden: boolean) => (heard || flagged) && !hidden;
