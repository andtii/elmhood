# Signing in

Stage 4 of [accounts-and-profiles.md](accounts-and-profiles.md), moved ahead of stage 3 (mute, block,
report) because a friends list needs accounts: a guest is only a cookie in one browser. Decided with
the owner on 2026-12-11.

## What players get

- Playing as a guest stays as it is. Nobody has to sign in.
- **Skapa konto eller logga in** in the menu, and **Har du ett konto? Logga in** on the join screen.
  One form for both: type your address, get a 6-digit code, type it in. **No password.**
- After that the game offers a **passkey**: next time Face ID, a fingerprint or the screen lock.
- **Google** works the same way once its keys are set (`deploy/cloudflare/set-google-key.sh`).
- A guest who signs in for the first time **becomes** the account: same player id, name and figure.
- Somebody new, with no guest in that browser, signs in on the title screen like everybody else. When
  the code is right (or Google has answered) they pick a name, and have an account at once.
  Anyone else becomes the account they have, with its figure; the guest they were is deleted.
- An account's name is its own. If another account has it already, the new one gets a number.
- The account panel: the ways in, signing out, downloading your data, deleting the account.

## Why this way

| Choice | Why |
|---|---|
| Mail is the base, not passkeys | Everyone has it, it works on every device, and it is how you get back in. A passkey alone is lost with the last device that has it |
| A code, not a link | The mail is often read on the phone while the game is on the computer, and a link opens in the wrong browser |
| No passwords | "Forgot password" needs mail anyway; a password adds a secret to leak and reuse |
| An address or Google must stay on the account | So losing a passkey never locks anyone out |
| Age (13) is asked once, not a birth date | Dataskyddslagen 2018:218; we don't want the date |

## How it works

Everything is in `packages/protocol/src/signin.ts`, run by the Worker (D1) and the dev server (a file).

- **Codes.** Kept as an HMAC under `JOIN_KEY`, so a copy of the database gives no codes. 10 minutes,
  5 guesses, once. To one address at most 4 an hour and 10 a day; to everyone 300 a day (the plan
  includes 3 000 mails a month). The answer is the same whether or not the address has an account.
- **Somebody new.** The right code for an address without an account, where nobody plays, answers
  `{pick}`: a flow of its own (10 minutes, 20 names) that says who they are. `POST /new {flow: pick,
  name, look}` makes the player, the account and the session in one go, with a new guest's limits and
  bars and the name rules; only then is the code used up. After Google the flow is in an HttpOnly
  cookie (`eh_n`) and the page comes back to `?konto=namn`. Until the code is right nothing says
  whether the address has an account.
- **Sessions.** Every sign-in makes a new cookie and ends the old one, so a cookie someone planted
  before the sign-in is worth nothing after it. A second sign-in on another device leaves the first.
- **Changing an account** (ways in, deleting) needs a sign-in within 15 minutes, so a computer left
  open doesn't give the account away. The server answers `reauth`, the panel asks for a new code.
- **An address that belongs to another account** is never taken from it: sign out first.
- **Passkeys** are checked by `@simplewebauthn/server`, with user verification required. They belong
  to the host name, so `www.elmhood.com` now redirects to `elmhood.com` (its page used to load there,
  with a cookie of its own and no way to join).
- **Google**: authorization code with PKCE, state (tied to the browser by a 10-minute cookie) and a
  nonce. If an account already has the same address, Google gets the player into it only when Google
  runs that address (gmail, Workspace): for others Google only checked it once, long ago perhaps. They
  sign in by mail and add Google.
- **The game server** hears about it from the join token as always: `kind` is `account`, and a guest
  who became one sends the new token in a `look` message.

## Turning it on

Signing in is off, and invisible, until `deploy/cloudflare/set-up-sign-in.sh` has been run: it turns
on Cloudflare Email Sending and sets who is responsible for the players' data, which the privacy page
(`/integritet`) must say before anyone hands over an address.

## Not built

- Bans and the admin page (stage 5); blocking, reporting and friends (next).
- "Sign out everywhere".
- Notes on the notice board aren't tied to accounts.
