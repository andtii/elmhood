import { padText, type Pad, type Follower } from '@elmhood/gamekit';
import type { ClientMessage } from '@elmhood/protocol';

/** A stick that moves sends at most this often (ms); a button at once; nothing new, once a second. */
const STICK_EVERY = 33, STILL_EVERY = 1000;
export function sendPad<F>(wire: { send(m: ClientMessage): void }, seat: number, l: { sent: Pad | null; sentAt: number; resting: boolean; follow: Follower<F> | null }, pad: Pad, now: number) {
    const s = l.sent, follow = l.follow;
    if (!follow || seat < 0 || l.resting) return;
    const buttons = !s || s.b !== pad.b;
    const stick = !s || Math.abs(s.mx - pad.mx) > 0.001 || Math.abs(s.my - pad.my) > 0.001;
    if (!(buttons || (stick && now - l.sentAt >= STICK_EVERY) || now - l.sentAt >= STILL_EVERY)) return;
    const n = follow.press(pad, now);
    wire.send({ type: 'match', act: 'pad', n, d: padText(pad) });
    l.sent = pad; l.sentAt = now;
}

