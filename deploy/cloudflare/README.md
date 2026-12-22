# Deploying elmhood.com on Cloudflare

One Worker serves everything on `elmhood.com`:

```
browser ──► Worker "elmhood" ──► static assets (apps/client/dist: the game client, town tiles)
                │
                └─ /ws, /trains, /health ──► Durable Object "town" ──► Container: Velt game server
                                                                       (server/, Linux x86_64 binary)
```

- The client is a static Vite build. Unknown paths fall back to `index.html`, so `?pos=` and
  `?at=` links work. In production it reaches the game server on the same origin:
  `wss://elmhood.com/ws` (see `apps/client/src/config.ts`).
- The game server is the unchanged Velt binary, cross-built for Linux (`build.sh`), in a
  distroless image (`Dockerfile`). Exactly one instance (`getByName('town')`), so every player
  shares one world. It sleeps after 10 minutes with nobody connected; the next visitor wakes it
  (a few seconds' cold start).
- A deploy that changes the server restarts it: `build.sh` writes a build id (the git trees of
  `server/` and the shared packages it imports, `town/roads.gen.json` and the Dockerfile) that `pnpm run deploy` passes as `SERVER_BUILD`, and the
  Worker restarts the running container on the next request when the id differs. Connected
  players drop for a few seconds and reconnect. Client-only deploys keep the server running, but every deploy resets the
  Durable Object, so connections drop then too. It takes the new code at once (`code_update_strategy` in `wrangler.jsonc`;
  by Cloudflare's default it may keep the old for five minutes).
  The id is in the image too, and the server says it in `/health` (`build`, with its road graphs' hashes, `roads` and
  `areas`): `pnpm release` waits, 10 minutes at most, until that is what it built, and fails when it isn't.
- Velt's own Cloudflare adapter (`--host host-cloudflare`) can't host this server yet:
  WebSockets are native-only there, and Durable Objects can't be written in Velt. When it can,
  the container can be replaced by a Velt Durable Object without changing the client.

## One-time setup

1. **Workers Paid plan** on the Cloudflare account ($5/month; Containers need it).
2. **elmhood.com as a zone in that account.** If you bought the domain elsewhere, add it to
   Cloudflare and switch the registrar's nameservers to Cloudflare's. There must be no existing
   DNS record for `elmhood.com` / `www.elmhood.com` (the deploy creates them as Custom Domains).
3. **Log in:** `cd deploy/cloudflare && pnpm exec wrangler login`
4. **Optional, live train timetable:** `pnpm exec wrangler secret put TRAFIKVERKET_API_KEY`
   (a free key from https://data.trafikverket.se/). Without it the board shows the sample timetable.
5. **Players and sessions** (who is who, signed join tokens): `bash set-up-accounts.sh` creates
   the D1 database `elmhood` in the EU jurisdiction (if missing) and sets the `JOIN_KEY` secret.
   The deploy binds the database by name (`wrangler.jsonc`) and the Worker creates its tables.
   Without the database or the key, accounts are off and players join with the name they type.
   Optional: `bash set-name-blocklist.sh` uploads the private list of words names and
   chat lines may not contain (without it nothing is filtered; a new list restarts the game server).
6. **Signing in** (accounts, `docs/design/sign-in.md`): `bash set-up-sign-in.sh` turns on Email Sending for
   elmhood.com and asks who is responsible for the players' data, for the privacy page
   (elmhood.com/integritet). Without it there is no signing in, only guests. Optional, sign-in with
   Google: `bash set-google-key.sh`. To make a player an admin (elmhood.com/admin/, `docs/design/admin.md`):
   `bash set-admin.sh <email>`, once they have an account with a passkey.
7. **Voice relay** (calls between players who can't reach each other directly): make a key in the
   dashboard (Realtime > TURN > Create), put `TURN_KEY_ID=` and `TURN_KEY_API_TOKEN=` in
   `server/.env`, `bash set-turn-key.sh`. Without it such calls don't connect.
7. **Photo jobs** (admins' photos of the real town, AGENTS.md section 34): `bash set-up-photos.sh`
   makes the private R2 bucket `elmhood-photos` in the EU. **The deploy needs the bucket to exist.**
   Admins open elmhood.com/foto/ (signed in with their passkey, as for /admin/). Then
   `bash set-up-photos.sh agent-key` for the `PHOTO_KEY` agents read them with (`pnpm photos`).

Tools needed locally: Docker running (wrangler builds the image), Velt 0.6 with the
`x86_64-unknown-linux-gnu` target (`velt target list`), pnpm.

## Deploy

```sh
cd deploy/cloudflare
pnpm run deploy        # build.sh (client + Linux server) then wrangler deploy
```

The first deploy pushes the container image; Cloudflare says to allow a few minutes before the
container answers. Check:

```sh
curl https://elmhood.com/health        # {"ok":true,"players":0}
curl https://elmhood.com/trains        # timetable JSON ("source":"live" with a key)
pnpm exec wrangler tail                # Worker logs
```

Local checks without deploying: `pnpm run check` (types), `pnpm exec wrangler deploy --dry-run`,
and the image itself:

```sh
bash build.sh
docker build --platform linux/amd64 -t elmhood-server:local .
docker run --rm -p 18080:8080 elmhood-server:local     # then curl localhost:18080/health
```

## Cost (Cloudflare list prices, December 2026)

- Workers Paid: **$5/month**, includes 10 M Worker requests, 1 M Durable Object requests,
  400,000 GB-s DO duration, 25 GiB-hours memory, 375 vCPU-minutes, 200 GB-hours disk for
  containers, 1 TB egress (NA/EU). Static asset requests are free.
- Container `lite` (1/16 vCPU, 256 MiB, 2 GB disk), billed only while awake:
  - awake 24/7: memory ~$1.40 + disk ~$0.30 + CPU (active use only, small for this server) ≈
    **$2/month on top of the $5**;
  - asleep when nobody plays: proportionally less.
- `basic` (1/4 vCPU, 1 GiB) if more players need it: ≈ $7/month extra awake 24/7.
- Voice relay (TURN): 1,000 GB a month free, then $0.05/GB; a relayed call is about 50 MB an hour.
- Unclear from the docs: whether WebSocket messages proxied through the Durable Object count as
  DO requests (1 M included, then $0.15/M). One player sends ~15 messages/s (~54,000 per playing
  hour), so 1 M covers roughly 18 playing-hours a month; beyond that about $0.008 per
  player-hour. Watch the usage page after launch.

## Where the town stands

The town's Durable Object (`GameServer`), and with it the game server's container, is made in the
**EU jurisdiction** (`TOWN` and `town(env)` in `src/worker.ts`: `env.GAME.jurisdiction('eu')
.getByName('town-eu', { locationHint: 'weur' })`). Before, it was `env.GAME.getByName('town')`, which
Cloudflare placed in North America; a Durable Object never moves, so the town is a new object.

- **What decides the place.** The jurisdiction guarantees the object runs and stores only in the EU;
  the location hint (`weur`) is best effort and counts only when the object is first made. The
  container (`scheduling_policy: durable_object`) runs where the object's jurisdiction allows (EU:
  Cloudflare's WEUR and EEUR); its `constraints` can't be set with that policy, so its exact region
  can't be chosen. Neither costs anything extra.
- **The move** (`src/move.ts`, tests in `tools/scripts/townMove.test.ts`): the first time the new object
  is asked anything, it asks the old one by RPC to retire (no more writes or players; it keeps the
  disc golf rounds and the trains in its storage and stops its container) and then for its storage
  page by page, and writes it all in one transaction with the mark `move:done`. Every key comes but
  `keyFingerprint` (it describes the old container). A key the new object has is never overwritten,
  and with the mark there it never asks again. While the old one can't be reached it answers 503
  "starting, try again shortly"; it never starts empty. The old object keeps all its data.
- **Players connected at the move** lose their WebSocket when the old container stops and reconnect
  by themselves through the Worker, which sends them to the new object.
- **Going back** is one line: `home: null` in `TOWN`. The old object is the town again, with its data as
  it was at the move; whatever was written in the new one after (notes, scores, rounds, the bus
  quota's day, the boards read since) stays there and is not seen. Moving again after going back needs
  a new `name` (the new object has its mark).
- **How the tick keeps its time**: `/health` says `tick: { n, gap, work, workMax }` for the last minute: ticks, the longest gap between two
  (ms; 66.7 is on time), and a tick's own work, mean and longest (ms). A long gap with little work: something else held the server
  (a feed being read, too little processor).
- **Where it is now**: `/health` says `town: { jurisdiction, colo }` (the object's data centre, from
  Cloudflare's trace) and the container's `region` and `country` (`CLOUDFLARE_REGION`,
  `CLOUDFLARE_COUNTRY_A2`, set by Cloudflare's runtime).

## Files

- `wrangler.jsonc`: Worker, assets, container (Durable Object scheduling), routes for
  `elmhood.com` and `www.elmhood.com` (www redirects to the apex in `src/worker.ts`).
- `src/worker.ts`: routing, container start, health wait, sleep timeout, secret pass-through, `/api/join`, `/api/turn`.
- `src/players.ts`: players and sessions in D1 (tables made on first use).
- `src/photos.ts`: photo jobs in D1 and R2.
- `set-up-accounts.sh`, `set-name-blocklist.sh`: the D1 database and `JOIN_KEY`; the private name blocklist.
- `set-turn-key.sh`: the voice relay's key.
- `set-up-photos.sh`: photo jobs' private bucket, and who may take photos.
- `Dockerfile`, `build.sh`: image and build. `bin/` is build output (git-ignored).
