// What a phone makes of a page that records: iOS and Android put the page in a call while the mic is open
// (Safari's volume slider shows a phone, the sound goes through the call's channel, thinner, and the
// game's music stops showing as playing). No page can record without that. So on a phone the mic is
// open only while the switch is on: it is closed at once when it goes off (mic.ts), and the page's audio
// session is given back (navigator.audioSession, Safari 17 on): media, as before the mic was opened.
// On a computer nothing changes: the mic stays open a while after the switch goes off, so turning it on
// again is heard at once. Pure but for `setSession`, tested.

/** A phone or a tablet: a device that takes a recording page into a call. iPadOS says it is a Mac: its touch points tell. */
export function callsWhenRecording(agent: string, touchPoints: number): boolean {
    return /iPhone|iPad|iPod|Android/.test(agent) || (/Macintosh/.test(agent) && touchPoints > 1);
}

/** How long the mic stays open after the switch goes off (ms): not at all on a phone. */
export const MIC_IDLE_DESK = 30000;
export const micIdle = (agent: string, touchPoints: number): number => (callsWhenRecording(agent, touchPoints) ? 0 : MIC_IDLE_DESK);

/** The audio session a page asks for: recording, or what the browser picks itself (media, for the game and the radio). */
export const sessionFor = (recording: boolean): 'play-and-record' | 'auto' => (recording ? 'play-and-record' : 'auto');

type WithSession = Navigator & { audioSession?: { type: string } };
/** Tells the browser whether the page records (where it has navigator.audioSession; elsewhere nothing). */
export function setSession(recording: boolean, nav: WithSession = navigator): void {
    const s = nav.audioSession;
    if (!s) return;
    const type = sessionFor(recording);
    try { if (s.type !== type) s.type = type; } catch { /* (a type this browser doesn't know) */ }
}
