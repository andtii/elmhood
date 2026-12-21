// Chat between players who stand close to each other: somebody starts one, whoever stands near one
// of those in it can join, and walking away leaves it. The server (server/src/chat.velt) decides
// who is in which chat and passes the lines on to those in it; it stores none of them.
//
// Written as plain TypeScript that the Velt server compiles too (like bodies.ts).

/** Longest line, in characters. */
export const CHAT_MAX_TEXT = 200;
/** Most players in one chat. */
export const CHAT_MAX_PLAYERS = 20;
/** How near (m) somebody has to stand for the client to offer to start a chat... */
export const CHAT_START_NEAR = 6;
/** ...or to join theirs. */
export const CHAT_JOIN_NEAR = 8;
/** The server takes it from this much farther away (m): people move while a message travels. */
export const CHAT_SLACK = 4;
/** Farther (m) than this from everyone else in the chat, you have left it. */
export const CHAT_LEAVE = 40;
/** Lines a player may send at once, and how many a second after that. */
export const CHAT_BURST = 5;
export const CHAT_RATE = 0.7;

/** Letters that must not go through: control characters, zero-width ones and the marks that turn
 *  text round (they could make a line look like somebody else's). */
function hidden(code: number): boolean {
    return code < 32 || (code >= 127 && code < 160) || (code >= 0x200b && code <= 0x200c) || code == 0x200e || code == 0x200f
        || (code >= 0x2028 && code <= 0x202e) || (code >= 0x2060 && code <= 0x2069) || code == 0xfeff;
}

/** A line as it goes out: one line, no hidden characters, no runs of spaces, not too long; "" if
 *  nothing is left. (U+200D stays: it holds emoji together.) `max`: characters, a report's note has more. */
export function cleanChat(text: string, max: number = CHAT_MAX_TEXT): string {
    let out = '';
    let n = 0;
    let space = false;
    for (const c of text) {
        const code = c.charCodeAt(0);
        if (c == ' ' || c == '\n' || c == '\r' || c == '\t' || code == 160 || code == 0x2028 || code == 0x2029) {
            space = true;
            continue;
        }
        if (hidden(code)) continue;
        if (n >= max) break;
        if (space && out != '') {
            if (n + 1 >= max) break;
            out += ' ';
            n += 1;
        }
        space = false;
        out += c;
        n += 1;
    }
    return out;
}
