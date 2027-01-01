// What a phone makes of a page that records: iOS and Android put the page in a call while the mic is open
// (Safari's volume slider shows a phone, the sound goes through the call's channel, thinner, and the
// game's music stops showing as playing). No page can record without that. So on a phone the mic is
// open only while the switch is on: it is closed at once when it goes off (mic.ts), and the page is media
// again. On a computer nothing changes: the mic stays open a while after the switch goes off, so turning
// it on again is heard at once. Pure, tested.
// The page leaves navigator.audioSession alone: set to 'play-and-record' by hand, Safari sends the sound
// to the call's earpiece, which on an iPad is very quiet, where its own choice (auto) keeps the speaker.
import { isIPad } from '../deviceKind.ts';

/** A phone or a tablet: a device that takes a recording page into a call. */
export const callsWhenRecording = (agent: string, touchPoints: number): boolean => isIPad(agent, touchPoints) || /iPhone|iPod|Android/.test(agent);

/** How long the mic stays open after the switch goes off (ms): not at all on a phone. */
export const MIC_IDLE_DESK = 30000;
export const micIdle = (agent: string, touchPoints: number): number => (callsWhenRecording(agent, touchPoints) ? 0 : MIC_IDLE_DESK);
