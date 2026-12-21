# Accounts and profiles: design proposal

Status: decided (section 10). Stage 1, signed guest identity, is built (AGENTS.md section 20).
**Changed 2026-12-21 (the owner):** voice is for accounts only, not for guests after a 13+ check
(Q1 below): signing up asks 13+, so every member has answered it. Writing in a chat, the arcade's
top lists and the wardrobe are for accounts too; a guest gets a figure of its own. AGENTS.md
section 20, "Members only".
Where stage 1 differs from this text: names may be 2 characters (Bo, Li, Ed are real names);
`Peer`s ride in the snapshot (`peers`) rather than as separate `peer` messages, so a client never
sees an entity before it knows who it is; a new `JOIN_KEY` restarts the game server instead of
both keys being accepted for a while; the D1 tables are created by the Worker on first use.
Stage 2, profiles and the wardrobe, is built too. Where it differs: the look is the compact code
the Kuller figure already used (`k2` and ten base-36 palette indices: skin, hair style, hair
colour, top colour, bottom colour, knit colour, accessories, top, bottom, hat) rather than a JSON
`Look`, in `packages/protocol/src/look.ts` (not `profile.ts`); the wardrobe uses the existing
palettes (Q6), so body presets, shoes and hat colours wait for a palette of their own; hair styles
are short, bob, bun, curls and buzz; the device's figure (localStorage, as before) is migrated
into the profile on the first join instead of a new `elmhood:profile` key; the wardrobe is the
figure creator (K) that already existed.
Stage 4, signing in, is built before stage 3, and differently: **[sign-in.md](sign-in.md)** (mailed
codes as the base, with passkeys and Google; the privacy page and the cleaning up came with it).
Stage 3, mute, block and report, is built (AGENTS.md section 20, "Mute, block, report"). Where it
differs: blocks and mutes are for accounts (members only), kept in the `blocks` table the friends'
blocks already had (`mute` 1 is the design's `mute_only`), changed through `/api/friends` (acts
`mute`, `unmute`) rather than a `/api/blocks` of their own; a guest blocks and mutes on its device
only where members-only is off. `block` / `unblock` on the socket carry a list (`pids`), so a
page's whole list goes in one message after `welcome`. Reports have no `voice` reason (voice is for
members, and "Trakasserier" covers it) and no `handled` or `outcome` yet; the reporter's public id
is cleared when they delete their account. Staff read them on the admin page (section 35 of
AGENTS.md), not behind Cloudflare Access.
Prices and limits were checked on 2026-12-08 (sources at the end).

## 1. Recommendation

1. **Guest play stays the default.** Nobody has to sign in to walk around, look at the town or
   talk on voice chat. A guest gets a random, signed guest id in a cookie, so that mutes, blocks
   and bans stick to a person and not to a name anyone can type.
2. **Sign-in, first:** **passkeys**, plus **Sign in with Google** as the second way (for a new
   device, or when a passkey is lost). Both are free and need no email sending. A passkey account
   needs no email address at all, which is the most private option there is.
   **Later:** email magic links (once Cloudflare Email Sending is out of beta, or with Resend),
   and Discord if players ask for it. **Not:** Apple ($99/year, only worth it with an iOS app),
   Cloudflare Access for players (made for staff, billed per seat), or a hosted auth service (a
   third party sees every player and takes over the login UI, which this game doesn't need).
3. **Storage:** one **Cloudflare D1** database created with the EU jurisdiction holds accounts,
   sign-in methods, profiles, blocks and reports. It is included in the Workers Paid plan we
   already pay for, at every size up to 100,000 players. No KV, no R2: avatars are procedural, so
   there are no uploads. The game server container keeps nothing: its disk is wiped when it sleeps.
4. **Trust:** the Worker is the only thing that reads the database. It signs a short-lived
   **join token** (HMAC-SHA256, 5 minutes) holding the player's public id, display name and
   profile. The client sends it in `hello`, and the Velt server checks it with `velt/crypto`. A
   spike showed this works in Velt 0.6 (0.02 ms per check). The server stops taking names
   from the client. Only the Worker can sign, so nobody can claim another player's name or profile.
5. **Profiles** are a small versioned JSON (about 200 bytes): display name, body, skin, hair,
   clothes with colours from curated palettes, a hat. They go over the wire **once** when a
   player comes into view and again when they change, not 15 times a second in every snapshot
   like the name does today.
6. **Safety:** name rules and a reserved/offensive list checked by the Worker, **mute** (local)
   and **block** (enforced by the server: no voice either way), a report button that stores a
   report in D1, and a small admin page behind Cloudflare Access (free for up to 50 staff).
   Voice chat needs a one-time "I am 13 or older" check. Only one cookie, and it is strictly
   necessary, so no cookie banner. Players can delete their account and export their data
   themselves.

What needs the owner: section 10 (and the last column of the plan in section 9). The most important questions are whether voice chat is
allowed for guests (my recommendation: yes, after the 13+ check), who the data controller is in
the privacy policy, and whether to keep the paid Workers plan (already needed for the container).

## 2. How a player joins today

- The client asks for a name, keeps it in `localStorage['elmhood:name']` and sends
  `{ type: 'hello', name, version }` (`apps/client/src/net/net.ts`, `App.tsx`).
- The server (`server/src/world.velt`) trims the name to 1–20 characters and accepts it. It does
  not check that the name is unique (the old `room.velt` did). Two players can both be "Anna",
  and anyone can call themselves "Admin".
- Every snapshot (15 per second) carries every visible entity's `name`.
- What a player looks like is derived from the name (`lookFor(seed)` in
  `apps/client/src/player/avatar/look.ts`). So whoever takes your name also takes your look.
- Hosting (`deploy/cloudflare`): one Worker serves the static client and forwards `/ws`,
  `/trains` and `/health` to one Durable Object (`town`). That object owns one container running
  the Velt server, which sleeps after 10 minutes with nobody connected. The container's disk is
  ephemeral (wiped on sleep), so the game server must not be where accounts live.
- The voice lane (`core/voice`) adds `{ type: 'signal', to, data }`, relayed to one nearby
  player by session id. Session ids change on every connect, so blocks and mutes need a stable id.

## 3. Login options

### 3.1 Comparison

| Option | Friction for the player | Cost | Privacy (what we store) | Effort | Verdict |
|---|---|---|---|---|---|
| **Guest** (signed random id in a cookie) | none | free | a random id, a name, a look | small | **Keep, always the default** |
| **Passkeys / WebAuthn** | one tap (Face ID, fingerprint, PIN); autofill works in current browsers | free | a public key and a credential id; no email | medium (`@simplewebauthn/server` runs on Workers) | **First** |
| **Google OAuth** | two taps; almost everyone has an account | free; brand verification needs a privacy policy and a real homepage | Google's subject id; email only if we ask (we don't need it) | small–medium (`arctic` or hand-written, about 150 lines) | **First** |
| **Email magic link** | type an email, switch to the mail app, click | Cloudflare Email: 3,000/month included, then $0.35 per 1,000 (beta). Resend: 3,000/month free (100/day) | an email address | medium, plus deliverability (SPF/DKIM/DMARC) and abuse (people mail-bombing others) | **Later** |
| **Discord OAuth** | two taps for gamers; many locals won't have it | free | Discord id | small once one OAuth works | **Later, if asked** |
| **GitHub OAuth** | only developers have it | free | GitHub id | small | **No** (developers can use a passkey) |
| **Apple** | two taps on Apple devices | $99/year developer membership | Apple id; private relay email | medium (a JWT client secret that expires every 6 months) | **No**, unless an iOS app comes |
| **Cloudflare Access / Zero Trust** | a Cloudflare login page; an email PIN | free for 50 users, then $7 per user per month; each login takes a seat | email | small | **No for players; yes for the admin page** |
| **Hosted auth** (Clerk, Auth0, Supabase, Firebase, WorkOS, Stytch) | good login UI | free tiers of 10k–1M users (table 3.2) | the provider holds every player's data; a US company processing data (transfer assessment) | small to start, large to leave | **No** |

### 3.2 Hosted auth free tiers (for reference)

| Service | Free | After |
|---|---|---|
| Clerk | 50,000 monthly retained users | Pro $25/month, then $0.02 per user |
| Auth0 | 25,000 MAU | Essentials from $35/month |
| Supabase Auth | 50,000 MAU; free projects pause after a week idle | Pro $25/month with 100k MAU |
| Firebase Auth (Identity Platform) | 50,000 MAU | about $0.0055 per MAU |
| WorkOS AuthKit | 1,000,000 MAU | $2,500/month per extra million |
| Stytch | 10,000 MAU | not stated |

They are cheap, but none of them adds anything a passkey plus one OAuth provider can't do on
our own Worker. Each would bring a processor holding every player's data (with a DPA and, for US
companies, a transfer assessment), a third-party login screen, and a dependency that's hard to
leave.

### 3.3 Why passkey plus Google

- A passkey account is just a display name and a public key. There is no email to leak, no
  password to reuse and no email to send. Passkeys work for about 95% of users (caniuse), and
  synced passkeys (iCloud Keychain, Google Password Manager) survive a new phone.
- The weak spot of passkeys is "I lost every device", and Google covers it. A signed-in player
  can link both, and the settings page encourages a second method.
- Magic links are what people expect when they have neither. They cost money past 3,000 a month,
  need email deliverability work, and make us store email addresses. Add them when there is
  demand.

## 4. Where data lives

### 4.1 Comparison

| Store | Fits for | Against | Verdict |
|---|---|---|---|
| **D1** (SQLite, EU jurisdiction) | accounts, credentials, profiles, blocks, reports, sessions; SQL; 30-day Time Travel restore; the Worker reads it directly | one writer per database (fine at our write rates) | **Yes: the source of truth** |
| **KV** | config, caches | eventually consistent (a change can take 60 s or more to show up everywhere), 1 write per second per key; not EU-restricted by default | No (a ban or a name change must take effect at once) |
| **Durable Object SQLite** (inside `town`) | data the game server needs on every tick | the `town` object is also the container's owner: putting accounts there puts every login through the one game object, and the data would only be reachable through it | No for accounts; maybe later for game state that must survive a restart (home spots) |
| **R2** | uploaded images | we have no uploads: avatars are procedural | Not needed. Only if custom images ever come, which they shouldn't (moderating images is a heavy job) |
| **Container disk** | nothing that must last | wiped on every sleep and restart | Never |

### 4.2 Cost at 10 / 1,000 / 100,000 players

Assumptions: each player plays 10 sessions a month. Each session does one join-token request
(about 3 rows read: session, account, profile) and writes `last_seen` once. One profile edit and
one sign-in per player per month. About 2 KB per player stored, with credentials and blocks.

| | 10 players | 1,000 players | 100,000 players | D1 included in Workers Paid |
|---|---|---|---|---|
| Rows read/month | ~300 | ~30,000 | ~3 M | 25 billion |
| Rows written/month | ~150 | ~15,000 | ~1.5 M | 50 million |
| Storage | ~20 KB | ~2 MB | ~200 MB | 5 GB (max 10 GB per database) |
| **D1 cost** | **$0** | **$0** | **$0** | on top of the $5/month already paid |
| Magic-link email (if added; 1 mail per player per month) | $0 | $0 | ~$34/month (Cloudflare, $0.35 per 1,000 past 3,000) | |
| Passkey / Google | $0 | $0 | $0 | |

Accounts are a rounding error. What costs money at scale is the game itself: the WebSocket
messages through the Durable Object (incoming messages billed 20:1, 1 M requests included, then
$0.15 per million) and a bigger container. One `lite` container won't hold 100,000 players
anyway. That is a sharding question for the server lane, not this one.

**Backups:** D1 Time Travel restores to any minute of the last 30 days. On top of that, a
weekly `wrangler d1 export` to a private place is cheap insurance against deleting the database
itself. Remember that Time Travel also keeps deleted accounts for 30 days: the privacy policy
must say so (section 7.4).

## 5. Sessions and trust

### 5.1 The pieces

```
browser ──(cookie eh_s)──► Worker /api/*  ──► D1 (EU)
   │                          │ signs join tokens with JOIN_KEY
   │  wss /ws ──► Worker ──► DO "town" ──► container: Velt server (checks tokens with JOIN_KEY)
   └─ hello { token } ─────────────────────────────────►
```

- **Session cookie** `eh_s`: an opaque random id (32 bytes, base64url), `HttpOnly; Secure;
  SameSite=Lax; Path=/; Max-Age=31536000`. D1 stores only `sha256(id)`, so a database leak
  doesn't leak sessions. Guests get one too (`kind = 'guest'`). It is the only cookie, and it is
  strictly necessary for the service the player asked for: no consent banner (section 7.5).
- **CSRF:** every state-changing `/api/*` call must be `POST` with `Content-Type:
  application/json`, and the Worker checks that `Origin` is `https://elmhood.com` (or the dev
  origin). With `SameSite=Lax` that is enough. No CSRF tokens needed.
- **Join token**: `base64url(json) "." base64url(HMAC-SHA256(JOIN_KEY, base64url(json)))`.
  The Worker gives one to the page at `POST /api/join` (cookie-authenticated), valid for 5
  minutes. The client fetches a new one for each (re)connect.

  ```json
  { "v": 1, "pid": "p_7Q2mK9xa", "kind": "account", "name": "Åsa", "exp": 1796753873,
    "look": { "v": 1, "body": 2, "skin": 3, "hair": ["long", 2], "top": ["jacket", 11],
              "bottom": ["trousers", 1], "shoes": 0, "hat": ["cap", 4] },
    "voice": true }
  ```

  `pid` is a **public** id: random, stable for the account (or the guest cookie), and not the
  database key. It is what other clients see and what blocks refer to. `voice` is true once the
  player has made the 13+ check (section 7.3).
- **`JOIN_KEY`** is a Worker secret (`wrangler secret put JOIN_KEY`). The `GameServer` Durable
  Object already hands `TRAFIKVERKET_API_KEY` to the container through its environment and
  restarts the container when the key's fingerprint changes. `JOIN_KEY` uses the same path, so
  key rotation already works. During a rotation the server accepts the old and the new key for
  one token lifetime.

### 5.2 Why a token in `hello` and not headers from the Worker

The other option: the Worker reads the cookie on the `/ws` upgrade and adds an
`x-elmhood-player` header, which the server trusts because only the Durable Object can reach it.

| | Signed token in `hello` | Worker-injected header |
|---|---|---|
| Server trusts | a signature (cryptography) | the network path (only the DO can reach the container) |
| Local dev (`pnpm dev` proxies straight to `pnpm run server`, no Worker) | works with a dev key; `velt test` can mint tokens | needs a fake header in dev, and the dev server trusts any header |
| Profile change mid-game | new token, sent over the open socket | needs a reconnect, or a second channel |
| Extra request per connect | one `POST /api/join` (~1 D1 query) | none |
| Velt support | spike: works (section 5.4) | reading request headers works too |

**Recommended: the token.** It doesn't depend on how the server is hosted (the README expects a
Velt Durable Object to replace the container one day), it is testable, and it carries profile
changes. In both designs the Worker must strip any `x-elmhood-*` header coming from the browser.

### 5.3 Can a client fake another player?

- **Name or look:** no. They come only from the signed token, and the server ignores the `name`
  field in `hello` once `JOIN_KEY` is set.
- **Someone else's token:** only by stealing it (XSS or a shared computer), and then only for 5
  minutes. The server allows **one connection per `pid`**: a second `hello` with the same pid
  closes the first connection. Tokens are not stored anywhere but in memory.
- **Guests taking an account's name:** the Worker refuses a guest name that is an account's
  name. Guests' tags are drawn differently (grey, "guest" in the tooltip), and the server makes
  names unique among the players online by adding a number ("Anna 2") on a clash.
- **Dev mode:** with no `JOIN_KEY` set, the server keeps today's behaviour (name from `hello`)
  and logs a warning at start. Production must always set the key. The deploy script refuses to
  deploy without it.

### 5.4 Spike: can Velt 0.6 check the token?

Yes. `velt/crypto` has `hmacSha256` and `timingSafeEqual`, and `velt/encoding` has
`base64UrlDecode` and `utf8Decode`. Together with `JSON.parse<T>` that covers everything.
`velt/crypto` has no Ed25519, but it has `p256Verify` (ES256). ES256 would let the game
server hold only a public key. The catch is that Web Crypto gives a raw `r‖s` signature and
`p256Verify` wants DER, so it needs a 20-line converter.

Method: `docs/design/accounts-spike/` (not built or run by CI). `sign.mjs` makes tokens with
Web Crypto, as the Worker would (Node 22). `verify.velt` checks them with Velt 0.6.0
(`velt run verify.velt tokens.txt`, Windows dev PC):

```
hs256 good: ok sub=acc_01J9ZK name=Åsa i Älmhult guest=false
hs256 expired: rejected (expired)
hs256 forged: rejected (bad signature)
hs256 wrong key: rejected (bad signature)
hs256 garbage: rejected (malformed: Invalid base64 character at offset 0)
es256 good: ok sub=acc_P256 name=Bo guest=false
es256 tampered sig: rejected (bad signature)
hs256: 0.019 ms per check; es256: 2.170 ms per check
```

**HS256 is the pick:** it is 100 times cheaper, and the server is ours and runs inside
Cloudflare, so a shared secret is no extra risk. Switch to ES256 only if a third party ever runs
game servers.

### 5.5 Rate limits

| Where | Limit | How |
|---|---|---|
| `POST /api/guest` (new guest cookie) | 10 per minute per IP | Workers Rate Limiting binding (approximate, counted per Cloudflare location: fine for this) |
| `POST /api/join` | 30 per minute per session | rate-limit binding |
| Sign-in / passkey / OAuth start | 10 per minute per IP | rate-limit binding; Turnstile (free) if bots show up |
| Magic-link mail (later) | 3 per hour per address, 20 per day per IP | D1 counter (needs to be exact) plus the binding |
| `PUT /api/profile`, name changes | profile 20 per hour; name once per 7 days (accounts) | D1 timestamp |
| `POST /api/report` | 10 per hour per reporter | D1 |
| On the socket: `look` (profile change) | 1 per 5 s | server, like `teleport` today |
| On the socket: `block` | 30 per minute | server |
| Connections | 1 per `pid` | server |

## 6. Profile customization

### 6.1 What a player can change

| Field | Choices | Notes |
|---|---|---|
| Display name | 3–20 characters (section 7.1) | accounts: unique (case- and accent-folded), changed at most once a week; guests: not unique, never equal to an account's name |
| Body | 4 presets (height and build pairs) | today's random `height` and `build` become presets |
| Skin | 7 tones (`SKIN` palette) | |
| Hair | style (`short`, `long`, `buzz`, `bald`, later more) and one of 10 colours | |
| Top | kind (`jacket`, `hoodie`, `tshirt`) and one of 16 colours | the trim is derived, as today |
| Bottom | kind (`trousers`, `shorts`, `skirt`) and one of 9 colours | |
| Shoes | one of 6 | the sole is derived |
| Hat | `none`, `cap`, `beanie`, `sunhat` and a colour | today's `cap` hair style becomes a hat |
| Home spot | later, see 6.5 | not broadcast |

**Palette indices, not free hex colours.** The look stays "muted northern-European outdoor wear",
the profile stays tiny, and no one can make an invisible or blinding avatar. A palette can grow
by appending; existing indices never change meaning.

### 6.2 Schema (version 1)

TypeScript in `packages/protocol/src/profile.ts`, mirrored in `server/src/protocol.velt`:

```ts
export const LOOK_VERSION = 1;
export type Look = {
  v: 1;
  body: number;                       // 0..3 preset
  skin: number;                       // index into SKIN
  hair: [HairStyle, number];          // style, index into HAIR
  top: [TopKind, number];             // kind, index into JACKET
  bottom: [BottomKind, number];       // kind, index into TROUSERS
  shoes: number;                      // index into SHOES
  hat: [HatKind, number] | null;      // kind, index into CAPS
};
export type Profile = { v: 1; name: string; look: Look };
export function validLook(x: unknown): Look | null;    // one validator, used by Worker and client
export function lookFromSeed(seed: string): Look;       // today's random look, as a starting point
```

- **One validator.** `validLook` lives in `packages/protocol` and is used by the Worker, which
  signs only valid looks, and by the client. The Velt server checks only the shape
  (`JSON.parse<Look>`), because the Worker already checked the ranges. Out-of-range indices are
  clamped by the renderer anyway.
- **Versioning:** `v` bumps only on a breaking change. A reader that sees a newer `v` falls back
  to `lookFromSeed(pid)`. New optional fields don't need a bump.
- **Guests:** the same `Profile` in `localStorage['elmhood:profile']`. Today's
  `elmhood:name` is migrated into it on first load, and the starting look is
  `lookFromSeed(name)`, so current players keep looking the same. On sign-up the client sends its
  local profile, and the Worker validates it and stores it as the new account's profile.
  Guests keep everything.

### 6.3 On the wire

Drop `name` from the 15 Hz snapshot entities, and send who someone is only when it matters:

```ts
// client -> server
| { type: 'hello'; version: 2; token: string }                 // token from POST /api/join
| { type: 'look'; token: string }                              // after a profile change: a fresh token
| { type: 'block'; pid: string } | { type: 'unblock'; pid: string }

// server -> client
| { type: 'welcome'; id: number; tickHz: number; pid: string }
| { type: 'peer'; id: number; pid: string; name: string; guest: boolean; look: Look; voice: boolean }
| { type: 'snapshot'; t: number; entities: EntityLite[] }      // EntityLite = Entity without name
| { type: 'error'; message: string; code?: 'auth' | 'rate' | 'blocked' | 'banned' }
```

- The server keeps a `known: Set<i64>` per member. When building snapshots, any entity that is
  new to a member gets a `peer` message first, and any entity whose look changed gets one again.
  Entering a new 3×3 tile area costs one `peer` per player there, about 250 bytes each. Today
  every snapshot already carries every visible name.
- `PROTOCOL_VERSION` becomes 2. The server can accept version-1 `hello`s for a release while
  clients update (they are served together from one Worker, so in practice for minutes).
- The Velt server never talks to D1. It learns everything from tokens, so sleeping and restarting
  lose nothing.

### 6.4 Rendering cheaply

- `makeAvatar(seed, name)` becomes `makeAvatar(look: Look, name, guest)`. `lookFor(seed)` stays
  as `lookFromSeed` for NPCs and old clients. The palettes move from `avatar/look.ts` into
  `packages/protocol` so that the Worker validates against the same arrays.
- The body is still one skinned mesh with vertex colours and one shared material, so each
  avatar is one draw call. Hats and the new tops and bottoms are extra parts merged into the same
  geometry in `buildBody`, which costs no extra draw calls.
- A look change rebuilds that one avatar's geometry (a few ms, at most once every 5 s per
  player). Positions and animation are untouched.
- Name tags: one canvas texture per avatar, as today, redrawn only on a name change. A later
  optimisation is a shared atlas when 50 or more players are in view.
- An avatar editor (a "wardrobe" panel) renders the player's own avatar with the same function.
  There is no separate preview code.

### 6.5 Home spot (later)

Älmhult is a real town. A "home" pin on a real house can reveal where a real person, perhaps a
child, lives. If home spots come, they should be **plots the game offers** (allotments, park
benches, flats in a made-up building), never arbitrary addresses, and shown only to friends or
only to the player. They need persistent game state, so they belong in a later stage with their
own design.

## 7. Safety and law

### 7.1 Names

- NFC-normalised, then 3–20 characters from: Unicode letters in Latin script (so `åäöéü`),
  digits, space, `-`, `_`, `'` and `.`. No leading or trailing space, no double spaces, at most
  4 digits. This blocks emoji and zero-width tricks, and mixed scripts that look like Latin
  (Cyrillic "а").
- **Name key** for uniqueness and lists: lowercase, accents removed (`å→a`), leetspeak folded
  (`0→o`, `1→l`, `3→e`, `4→a`, `5→s`, `7→t`, `@→a`, `$→s`), separators dropped.
- **Reserved:** elmhood, älmhult/almhult, admin, moderator, mod, staff, support, system, server,
  official, ikea, kommun, polis, plus the owner's own names. A reserved name can be granted to an
  account by hand.
- **Offensive:** a word list (Swedish and English), checked against the name key both as
  substrings (slurs) and as whole words (milder words, to avoid the "Scunthorpe problem"). It
  lives in the Worker so it can be updated without a client release, but it is not public in
  the repo: a public list is a cheat sheet. Owner decision: section 9.
- Moderators can rename a player, after which the player chooses again. Repeated renames lead to
  a ban.

### 7.2 Mute, block, report (and voice)

| Action | Who sees it | Enforced by | Stored |
|---|---|---|---|
| **Mute** (voice only) | only me | my client (does not play their audio) | account: D1 `mutes`; guest: localStorage |
| **Block** | me; they are not told | the server: no voice signaling between us in either direction (`routeSignal` refuses, so no WebRTC connection forms); their name tag shows "blocked" and their avatar is drawn as a plain grey figure for me | account: D1 `blocks` (max 500); guest: localStorage |
| **Report** | moderators | the Worker stores it; the admin page lists it | D1 `reports` (reason, free text, both pids, time, the reporter's last 5 minutes of nearby players' pids) |

- Blocks are by `pid`, so they survive reconnects and name changes. After `hello` the client sends
  its block list (`block` messages), and the server keeps it in memory per connection. Blocks
  apply in both directions: A blocking B also stops B hearing A.
- Voice integration (`core/voice`): `routeSignal(from, to)` adds "and neither has blocked the
  other". The voice UI identifies speakers by the `peer` message (`pid`, name, guest). Mute is
  purely client-side in the voice lane's audio graph. The server only learns about blocks.
- **No recordings.** Recording voice for evidence brings consent and storage problems that are
  out of scope. Reports are text plus who was nearby.
- **Bans:** `accounts.banned_until` (and a ban on guest pids and, for a short time, IP hashes).
  The Worker refuses join tokens to banned players. Since tokens last 5 minutes and every
  reconnect needs a new one, a ban takes effect within minutes. For at once, an admin endpoint
  tells the server to drop a pid (a `POST /admin/kick` from the Worker to the container, behind
  `JOIN_KEY`).
- **Admin page:** `/admin` on the same Worker, behind **Cloudflare Access** (free up to 50
  users; the owner and moderators log in with their own email PIN or Google). It shows reports,
  lets moderators ban, unban and rename, and reads D1. This is the one place Access fits.

### 7.3 Age

- In Sweden a child can consent to an online service from age **13** (Dataskyddslagen 2018:218
  2 kap. 4 §; GDPR Art. 8 allows 13–16). The legal basis for accounts here is the contract (to
  provide the game), not consent, but voice chat with strangers is where children need
  protecting.
- Recommendation:
  - No birth date stored, ever.
  - Walking around as a guest: no question.
  - Voice chat, and creating an account: a one-time "I am 13 or older" checkbox. The client
    remembers it (`voice: true` in the token). It is honest gating, not verification, which is
    proportionate for a free game that collects almost nothing.
  - Under 13: walk, look and see others, no voice.
  - Revisit if the Swedish inquiry into raising the age limit changes the law.

### 7.4 GDPR

| Data | Why | Basis | Kept |
|---|---|---|---|
| public id, display name, look | to show you to others | contract | until deletion |
| passkey public key and credential id | sign-in | contract | until removed or deleted |
| Google subject id (no email) | sign-in | contract | until unlinked or deleted |
| email (only with magic links, later) | sign-in | contract | until deleted |
| session id hash, created and last seen | keep you signed in | contract | 1 year, or sign-out |
| mutes, blocks | your settings | contract | until deleted |
| reports (by or about you) | safety | legitimate interest | 1 year, then deleted |
| bans | safety | legitimate interest | ban length plus 1 year |
| IP addresses | rate limits, abuse | legitimate interest | not stored by us; hashed for at most 24 h for IP bans; Cloudflare's own logs per their terms |
| position in town | multiplayer | contract | memory only, never stored (the "last position" is in your own localStorage) |
| voice | voice chat | contract | never passes through or is stored by us (peer to peer WebRTC); a TURN relay, if added, sees encrypted media only |

- **Where:** D1 with `--jurisdiction eu` (set at creation, can't be added later). Processors:
  Cloudflare (DPA in their self-serve terms), Google (only as the sign-in provider the player
  chose), and an email provider if magic links come.
- **Deletion:** "Delete account" in settings deletes the account row and cascades to every table
  except reports filed *about* the player (kept anonymised for safety, up to 1 year). The
  privacy policy says D1 Time Travel keeps copies for up to 30 days.
- **Export:** `GET /api/me/export` returns all of the player's rows as JSON (Art. 15 and 20).
- **Privacy policy** (`/privacy`, Swedish and English): the controller (the owner's name and
  contact address), the table above, processors, rights, and the IMY complaint route. It is
  needed before Google brand verification anyway.
- No analytics or trackers. If any are ever added, they need consent and the cookie answer below
  changes.

### 7.5 Cookies

One cookie, `eh_s`, needed to keep the player's session: PTS says strictly necessary cookies
(their example: a login cookie) need no consent (LEK 2022:482 9 kap. 28 §). `localStorage`
falls under the same rule. Profile, mutes and the last position are things the player asked us
to remember, so they are fine too. A short cookie note in the privacy policy is enough: no
banner.

## 8. Data schema (D1)

```sql
-- accounts and guests share one table: kind = 'guest' | 'account'
CREATE TABLE players (
  id            TEXT PRIMARY KEY,           -- internal, random (never sent to other players)
  pid           TEXT NOT NULL UNIQUE,       -- public id, random, 'p_' + 10 chars
  kind          TEXT NOT NULL CHECK (kind IN ('guest','account')),
  name          TEXT NOT NULL,
  name_key      TEXT NOT NULL,              -- folded (7.1); unique among accounts only
  name_changed  INTEGER NOT NULL,           -- unix s
  look          TEXT NOT NULL,              -- JSON, Look v1
  voice_ok      INTEGER NOT NULL DEFAULT 0, -- the 13+ check
  banned_until  INTEGER,                    -- unix s, NULL = not banned
  created       INTEGER NOT NULL,
  last_seen     INTEGER NOT NULL
);
CREATE UNIQUE INDEX players_account_name ON players(name_key) WHERE kind = 'account';

CREATE TABLE credentials (                  -- how an account signs in
  id          TEXT PRIMARY KEY,             -- WebAuthn credential id (base64url) or 'google:' || sub
  player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('passkey','google','email','discord')),
  public_key  BLOB,                         -- passkeys: COSE key
  counter     INTEGER,                      -- passkeys: signature counter
  email       TEXT,                         -- only for type = 'email'
  created     INTEGER NOT NULL,
  last_used   INTEGER
);

CREATE TABLE sessions (
  id_hash     TEXT PRIMARY KEY,             -- sha256 of the cookie value
  player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  created     INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL
);

CREATE TABLE blocks (
  player_id   TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  blocked_pid TEXT NOT NULL,
  mute_only   INTEGER NOT NULL DEFAULT 0,   -- 1 = mute (client-side), 0 = block
  created     INTEGER NOT NULL,
  PRIMARY KEY (player_id, blocked_pid)
);

CREATE TABLE reports (
  id           INTEGER PRIMARY KEY,
  reporter_pid TEXT,                        -- NULL after the reporter deletes their account
  target_pid   TEXT NOT NULL,
  reason       TEXT NOT NULL CHECK (reason IN ('name','voice','harassment','cheating','other')),
  note         TEXT,                        -- max 500 chars
  nearby       TEXT,                        -- JSON array of pids near at the time
  created      INTEGER NOT NULL,
  handled      INTEGER,                     -- unix s
  outcome      TEXT
);
```

Guest rows are created lazily, on the first `POST /api/join`. Guests idle for 90 days are
deleted by a daily Cron Trigger, together with expired sessions and reports older than 1 year.
Signing up turns the guest row into an account (`kind = 'account'`, same `pid`), so blocks and
look carry over.

### HTTP API (Worker)

| Endpoint | Does |
|---|---|
| `POST /api/join` | creates a guest if there's no cookie (sets `eh_s`) and returns `{ token, pid, profile, kind }` |
| `PUT /api/profile` `{ name?, look? }` | validates and stores (guests too), returns a fresh token |
| `POST /api/passkey/register/options`, `.../register/verify` | creates an account from the current guest, or adds a passkey to an account |
| `POST /api/passkey/login/options`, `.../login/verify` | signs in (conditional UI: the name field offers passkeys) |
| `GET /api/oauth/google/start`, `GET /api/oauth/google/callback` | PKCE and state in a short cookie; signs in, or links to the current account |
| `POST /api/logout` | deletes the session; the client becomes a fresh guest |
| `GET /api/me`, `GET /api/me/export`, `POST /api/me/delete` | settings, export, deletion (asks for a passkey or Google again) |
| `GET/PUT /api/blocks` | list; add or remove (also mutes) |
| `POST /api/report` | `{ target_pid, reason, note }` |
| `/admin/*` | behind Cloudflare Access: reports, bans, renames |

## 9. Staged plan

Each stage is one lane PR (`core/accounts`, unless named), each well under 3,000 changed lines.

| Stage | Lane / PR | Delivers | Size (est.) | Needs from the owner |
|---|---|---|---|---|
| **0** | `core/accounts` (this PR) | this document | 1 file + spike | read and decide (section 10) |
| **1. Signed guest identity** | `core/accounts` | D1 database (EU), `players` and `sessions`, `POST /api/join`, `JOIN_KEY` secret through the DO to the container, Velt server checks tokens on `hello` (dev mode without a key), one connection per pid, unique online names, `PROTOCOL_VERSION` 2 with `peer` messages and names dropped from snapshots, name rules and reserved list | ~1,200 | create the D1 database and set `JOIN_KEY` (two wrangler commands); approve the name list |
| **2. Profiles and wardrobe** | `core/accounts` (client avatar + protocol) | `Look` v1 in `packages/protocol`, `makeAvatar(look)`, hats and new top/bottom kinds in `buildBody`, a wardrobe panel, `PUT /api/profile`, `look` message, localStorage migration from `elmhood:name` | ~1,800 | nothing (art direction: palettes stay as they are) |
| **3. Mute, block, report** | `core/accounts`, coordinated with `core/voice` | `block`/`unblock` on the socket, `routeSignal` refuses blocked pairs (voice lane merges first, or this rebases on it), mute in the voice UI, report dialog, `blocks` and `reports` tables, 13+ voice check | ~1,000 | decide guest voice (section 10, Q1) |
| **4. Sign-in: passkeys + Google** | `core/accounts` | `credentials`, WebAuthn (`@simplewebauthn/server`), Google OAuth (PKCE), guest → account upgrade keeping pid and look, sign-out, settings page, delete and export | ~2,200 | a Google Cloud OAuth client (free) and its brand verification; privacy policy text (controller name and contact) |
| **5. Privacy page, admin and bans** | `core/accounts` | `/privacy` (sv and en), `/admin` behind Cloudflare Access, bans, renames, kick, Cron cleanup, weekly export | ~1,200 | set up the Access application (free, up to 50); who the moderators are |
| **Later** | | magic links (Cloudflare Email when GA, or Resend), Discord, friends list, home plots (6.5), name-tag atlas | | money only for email past 3,000 a month |

Stages 1 and 2 don't need sign-in at all, and they fix today's real problems first:
impersonation, everyone looking like whoever has their name, and names in every snapshot. Stage 3
gives the voice lane the safety tools it needs. Stage 4 is the actual login.

## 10. Open questions for the owner

| # | Question | Options | Recommendation |
|---|---|---|---|
| 1 | Can guests use voice chat? | (a) yes, after the 13+ check; (b) accounts only; (c) nobody under an account, but guests hear others | **(a)**: forcing an account to talk kills the casual feel; blocks work on guest pids too, and bans can cover guest pids and IPs |
| 2 | First sign-in methods | (a) passkey + Google; (b) magic link only; (c) Google + Discord | **(a)**: free, no email to send or store |
| 3 | Who is the data controller in the privacy policy, and what contact address? | your name / a company / an association | Needed before stage 4 (Google requires a privacy policy). Use a role address such as privacy@elmhood.com |
| 4 | Should the offensive-name list live in the repo? | (a) private Worker secret or private D1 table; (b) public in the repo | **(a)**: a public list is a cheat sheet; the reserved list can be public |
| 5 | Unique display names? | (a) unique among accounts, guests free but never an account's name; (b) all unique, including guests; (c) none | **(a)** |
| 6 | Can players change the look of their avatar freely, or should the random look stay part of the fun? | (a) full wardrobe from palettes; (b) keep it random, reroll button | **(a)**, starting from today's random look so nobody changes unasked |
| 7 | Home spots in a real town | (a) only game-offered plots, private by default; (b) any spot; (c) not at all | **(a)**, later, with its own design |
| 8 | Moderators | (a) the owner only to start; (b) trusted locals | **(a)**, then (b) through the Access page |
| 9 | Delete idle guests after how long? | 30 / 90 / 365 days | **90 days** |

## Sources (checked 2026-12-08)

- D1 pricing: https://developers.cloudflare.com/d1/platform/pricing/
- D1 limits and Time Travel (30 days on Paid, 10 GB per database): https://developers.cloudflare.com/d1/platform/limits/
- D1 EU jurisdiction (set at creation only): https://developers.cloudflare.com/d1/configuration/data-location/ and https://developers.cloudflare.com/changelog/post/2025-11-05-d1-jurisdiction/
- KV pricing: https://developers.cloudflare.com/kv/platform/pricing/; consistency (60 s or more): https://developers.cloudflare.com/kv/concepts/how-kv-works/; limits: https://developers.cloudflare.com/kv/platform/limits/; data location: https://developers.cloudflare.com/kv/reference/data-location/
- Durable Objects pricing (WebSocket messages billed 20:1, SQLite storage): https://developers.cloudflare.com/durable-objects/platform/pricing/; storage billing changelog: https://developers.cloudflare.com/changelog/post/2025-12-12-durable-objects-sqlite-storage-billing/; point-in-time recovery: https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/
- R2 pricing: https://developers.cloudflare.com/r2/pricing/
- Containers: ephemeral disk: https://developers.cloudflare.com/containers/platform-details/architecture/
- Cloudflare Email Sending (beta): https://developers.cloudflare.com/email-service/; pricing: https://developers.cloudflare.com/email-service/platform/pricing/; limits: https://developers.cloudflare.com/email-service/platform/limits/
- Resend pricing: https://resend.com/pricing
- Cloudflare Zero Trust plans (50 free users, $7 per user after): https://www.cloudflare.com/plans/sase-zero-trust/; seats: https://developers.cloudflare.com/cloudflare-one/team-and-resources/users/seat-management/; one-time PIN: https://developers.cloudflare.com/cloudflare-one/integrations/identity-providers/one-time-pin/
- Turnstile plans (free): https://developers.cloudflare.com/turnstile/plans/
- Workers Rate Limiting binding: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- Clerk https://clerk.com/pricing · Auth0 https://auth0.com/pricing · Supabase https://supabase.com/pricing · Firebase https://firebase.google.com/pricing and https://cloud.google.com/identity-platform/pricing · WorkOS https://workos.com/pricing · Stytch https://stytch.com/pricing
- Apple Developer Program ($99/year): https://developer.apple.com/programs/ and https://developer.apple.com/help/account/capabilities/about-sign-in-with-apple/
- Google OAuth verification (not needed for non-sensitive scopes; brand verification): https://support.google.com/cloud/answer/13463073 and https://support.google.com/cloud/answer/13464321
- Discord OAuth scopes: https://docs.discord.com/developers/topics/oauth2 · GitHub OAuth apps: https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app
- Passkey support (95%): https://caniuse.com/passkeys; autofill and conditional UI: https://passkeys.dev/device-support/
- GDPR Art. 8: https://gdpr-info.eu/art-8-gdpr/ · Dataskyddslagen 2018:218 (age 13): https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2018218-med-kompletterande-bestammelser_sfs-2018-218/
- Cookies, PTS (necessary cookies need no consent): https://pts.se/internet-och-telefoni/kakor-cookies/
