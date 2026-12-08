// Voice chat signaling between two clients. The game server relays these as the opaque `data`
// string of a 'signal' message (messages.ts) and never looks inside, so only clients decode them,
// and a client must treat every field as untrusted.

/** Largest `data` the server relays (server/src/world.velt MAX_SIGNAL). */
export const MAX_SIGNAL = 16384;

export type IceCandidate = { candidate: string; sdpMid: string | null; sdpMLineIndex: number | null };

export type VoiceSignal =
  | { k: 'offer'; sdp: string }       // from the lower player id: start (or renegotiate) a call
  | { k: 'answer'; sdp: string }
  | { k: 'ice'; c: IceCandidate }     // a trickled ICE candidate
  | { k: 'bye' };                     // hang up (out of range, or the offer was declined)

export function encodeSignal(s: VoiceSignal): string {
  return JSON.stringify(s);
}

const isStr = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max;

/** Parses a relayed signal; null when it is not valid JSON or not a well-formed VoiceSignal. */
export function decodeSignal(data: string): VoiceSignal | null {
  if (typeof data !== 'string' || data.length > MAX_SIGNAL) return null;
  let v: unknown;
  try { v = JSON.parse(data); } catch { return null; }
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  switch (o.k) {
    case 'offer':
    case 'answer':
      return isStr(o.sdp, MAX_SIGNAL) && o.sdp.startsWith('v=0') ? { k: o.k, sdp: o.sdp } : null;
    case 'ice': {
      const c = o.c as Record<string, unknown> | null;
      if (typeof c !== 'object' || c === null || !isStr(c.candidate, 1024)) return null;
      const mid = c.sdpMid ?? null, line = c.sdpMLineIndex ?? null;
      if (mid !== null && !isStr(mid, 64)) return null;
      if (line !== null && !(Number.isInteger(line) && (line as number) >= 0 && (line as number) < 64)) return null;
      return { k: 'ice', c: { candidate: c.candidate, sdpMid: mid, sdpMLineIndex: line as number | null } };
    }
    case 'bye':
      return { k: 'bye' };
    default:
      return null;
  }
}
