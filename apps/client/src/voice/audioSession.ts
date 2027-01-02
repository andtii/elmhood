// What a phone makes of a page that records: iOS and Android put the page in a call while the mic is open
// (Safari's volume slider shows a phone, the sound goes through the call's channel, thinner, and the
// game's music stops showing as playing). No page can record without that. So on a phone the mic is
// open only while the switch is on: it is closed at once when it goes off (mic.ts), and the page is media
// again. On a computer nothing changes: the mic stays open a while after the switch goes off, so turning
// it on again is heard at once. Pure, tested.
// The page never asks for 'play-and-record' itself: asked for by hand, Safari sends the sound to the
// call's earpiece, which on an iPad is very quiet, where its own choice (auto) keeps the speaker. But once
// a page has recorded, iOS keeps it in the call after the mic is closed (the phone stays on the volume
// slider), until the page asks for media: so on a phone it asks for 'playback' when the mic closes, and
// gives the choice back to Safari ('auto') just before the mic opens again (navigator.audioSession,
// Safari and the other iOS browsers from 17 on; elsewhere nothing).
import { isIPad } from '../deviceKind.ts';

/** A phone or a tablet: a device that takes a recording page into a call. */
export const callsWhenRecording = (agent: string, touchPoints: number): boolean => isIPad(agent, touchPoints) || /iPhone|iPod|Android/.test(agent);

/** How long the mic stays open after the switch goes off (ms): not at all on a phone. */
export const MIC_IDLE_DESK = 30000;
export const micIdle = (agent: string, touchPoints: number): number => (callsWhenRecording(agent, touchPoints) ? 0 : MIC_IDLE_DESK);

type WithSession = Pick<Navigator, 'userAgent' | 'maxTouchPoints'> & { audioSession?: { type: string } };
const set = (nav: WithSession, type: 'auto' | 'playback') => {
    const s = nav.audioSession;
    if (!s || !callsWhenRecording(nav.userAgent, nav.maxTouchPoints ?? 0) || s.type === type) return;
    try { s.type = type; } catch { /* (a type this browser doesn't know) */ }
};
/** Just before the mic opens: Safari chooses again, as it did before the page ever recorded. */
export const beforeRecording = (nav: WithSession = navigator) => set(nav, 'auto');
/** The mic closed (or could not open): media again, out of the call. */
export const afterRecording = (nav: WithSession = navigator) => set(nav, 'playback');
