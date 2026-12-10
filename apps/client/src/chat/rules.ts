// Chat's rules on the client (pure, tested): what to offer the player (join the chat somebody near
// is in, or start one with whoever stands here), and how to say who. The server checks the same
// distances (server/src/chat.velt).
import { CHAT_JOIN_NEAR, CHAT_MAX_PLAYERS, CHAT_START_NEAR, type ChatInfo } from '@elmhood/protocol';

export type Spot = { id: number; x: number; y: number; z: number };

/** A chat to join or start, and with whom, the nearest first. */
export type Offer = { kind: 'join'; chat: number; who: number[] } | { kind: 'start'; who: number[] };

/** The chat `id` is in, or null. */
export const chatOf = (id: number, chats: ChatInfo[]): ChatInfo | null => chats.find((c) => c.members.includes(id)) ?? null;

/** What to offer the player at `me`, `others` being everyone in sight who can chat; null: nothing. */
export function offerFor(me: Spot, others: Spot[], chats: ChatInfo[]): Offer | null {
    if (chatOf(me.id, chats)) return null;
    const near = others.map((o) => ({ id: o.id, d: Math.hypot(o.x - me.x, o.y - me.y, o.z - me.z) }))
        .filter((o) => o.d <= CHAT_JOIN_NEAR).sort((a, b) => a.d - b.d);
    for (const o of near) {
        const c = chatOf(o.id, chats);
        if (c && c.members.length < CHAT_MAX_PLAYERS) return { kind: 'join', chat: c.id, who: [o.id, ...c.members.filter((m) => m !== o.id)] };
    }
    const who = near.filter((o) => o.d <= CHAT_START_NEAR && !chatOf(o.id, chats)).map((o) => o.id);
    return who.length ? { kind: 'start', who } : null;
}

/** "Anna", "Anna och Bo", "Anna, Bo och 2 till". */
export function nameList(names: string[]): string {
    if (names.length <= 2) return names.join(' och ');
    return names.length === 3 ? `${names[0]}, ${names[1]} och ${names[2]}` : `${names[0]}, ${names[1]} och ${names.length - 2} till`;
}

/** Who came and who went between two lists of members. */
export function changes(was: number[], now: number[]): { came: number[]; left: number[] } {
    return { came: now.filter((m) => !was.includes(m)), left: was.filter((m) => !now.includes(m)) };
}

/** How long (ms) a line hangs over somebody's head: time to read it. */
export const speechTime = (text: string) => Math.min(12000, 4000 + [...text].length * 70);

/** `text` in lines at most `max` wide (`width` measures), at most `rows` of them; what doesn't fit ends in "…". */
export function wrap(text: string, max: number, rows: number, width: (s: string) => number): string[] {
    const out: string[] = [];
    let line = '';
    let cut = false;
    const push = () => { if (out.length < rows) out.push(line); else cut = true; line = ''; };
    for (const word of text.split(' ')) {
        const longer = line ? `${line} ${word}` : word;
        if (width(longer) <= max) { line = longer; continue; }
        if (line) push();
        // a word longer than a whole line is broken
        for (const c of word) {
            if (line && width(line + c) > max) push();
            line += c;
        }
    }
    if (line) push();
    if (cut) {
        let last = out[rows - 1]!;
        while (last && width(`${last}…`) > max) last = [...last].slice(0, -1).join('');
        out[rows - 1] = `${last.trimEnd()}…`;
    }
    return out;
}
