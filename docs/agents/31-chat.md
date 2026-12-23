# 31. Chat (core area `chat`)

| What | Where |
|---|---|
| The numbers (how near, how many, how long a line) and `cleanChat`: shared by the server and the client, pure, tested | `packages/protocol/src/chat.ts` |
| Who is in which chat: start, join, leave, walking away, lines a second (pure, tested) | `server/src/chat.velt`; in the world: `chat` and `chatTick` in `world.velt`; tests in `server/tests/chat.test.velt` |
| What the prompt offers, names in words, wrapping a bubble's text (pure, tested) | `apps/client/src/chat/rules.ts` |
| The word filter (pure, tested): reads the private list, compares folded text | `packages/protocol/src/wordfilter.ts`; the server's list: `blockedWords` in `server/src/token.velt` |
| This client's chats, lines, unread count | `apps/client/src/chat/store.ts` |
| Blocked players, whose lines and bubbles don't show (section 20) | `apps/client/src/safety/` |
| The prompt (zone E), the panel (zone D), C | `apps/client/src/chat/Chat.tsx`, `chat.css` |
| The bubbles over people's heads | `apps/client/src/chat/speech.ts`, shown by `net/RemotePlayers.tsx` |

- Stand within 6 m of somebody and "Chatta med …" shows (C, or a tap): that starts a chat with you in it. Everyone within 8 m of anybody in it is offered to join, at any time; nobody has to let them in. A chat holds 20. Whoever is in a chat that isn't yours has "• • •" over their head.
- You walk on while you chat. Farther than 40 m from everyone else in it (a jump too) you have left it; alone in one, it lasts while any player is within 40 m. The last one out ends it. A reload or a lost connection leaves it.
- **Writing is for members** where accounts can be made (section 20): a guest may join a chat and read it, but the server refuses its `start` and `say`, and the panel offers "Bli medlem för att skriva" instead of the field.
- **Nothing is stored.** The server passes a line on to those in the chat at that moment and keeps none; somebody who joins sees only what is written after. The client keeps its lines until it enters another chat or reloads.
- Lines are one line of at most 200 characters, cleaned by the server (`cleanChat`: no control or zero-width characters, nothing that turns text round), five at once and then 0.7 a second. They are drawn as text, never as HTML.
- **The word filter** is the server's: a line that holds a word of the private list is sent to nobody, and its writer gets "det där går inte att skriva här" (the line still counts against the rate). The list is the names' one, `NAME_BLOCKLIST` (section 20; a word with `=` only as a word of its own, with å, ä and ö as letters of their own so ordinary words pass; any other one anywhere): on elmhood.com the secret, which the Worker passes to the game server's container (a new list restarts it), in dev the environment or `server/.env` on one line with commas. Never write it, or a word of it, in the repo: the tests have made-up words. Without one nothing is filtered, and the server says so when it starts. Lines are compared folded (`WordFilter`): case, accents, look-alike letters (Cyrillic, Greek, 𝓼𝓬𝓻𝓲𝓹𝓽, 1337), letters drawn out, and spaces, dots or emoji between letters. Over a gap a match must be whole words or letters standing alone, so two ordinary words that meet pass.
- **A name in the panel** opens "Tysta", "Blockera" / "Sluta blockera" and "Anmäl" for that player (section 20, "Mute, block, report"; the hiding of before is blocking now, and the players hidden then are blocked). A blocked player's lines and bubbles don't show; their name says "(blockerad)". Those blocked who aren't in the chat are listed under "Blockerade" in the panel, with "Sluta blockera". Without accounts (dev mode) there is no public id: blocked until the connection ends.
- No chat during kurragömma: whoever plays a running round is put out of theirs, and is neither offered nor near to anybody (it would give hiders away).
- Wire: `chat {action: start | join | leave | say, chat?, text?}` to the server; `chats {list}` (the chats with anybody in your interest area, when that changes), `chat {chat, from, text}` and `error` with code `chat` from it. Who somebody is comes from their `Peer`.
- In a chat Enter writes (instead of searching: `/` still does), and Enter on an empty line or Esc goes back to walking. While flying C is still down.
- `?probe=1` adds `__elmhood.chat()` and `__elmhood.said(id)`.
