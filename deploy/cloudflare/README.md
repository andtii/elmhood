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
  players drop for a few seconds and reconnect. Client-only deploys keep the server running.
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
   Optional: `bash set-name-blocklist.sh` uploads the private list of words names may not contain.
6. **Optional, notes as GitHub issues:** every sticky note on the boards becomes an issue in the
   milestone "Anslagstavlan" (label `anslagstavlan`), closed when the note is taken down. Make a
   fine-grained token (only `andtii/elmhood`, Issues: read and write), put
   `GITHUB_NOTES_TOKEN=github_pat_…` in `server/.env` and run `bash set-github-token.sh`. Without it
   notes stay in the game only. Notes from before the token get their issues a few at a time.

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
- Unclear from the docs: whether WebSocket messages proxied through the Durable Object count as
  DO requests (1 M included, then $0.15/M). One player sends ~15 messages/s (~54,000 per playing
  hour), so 1 M covers roughly 18 playing-hours a month; beyond that about $0.008 per
  player-hour. Watch the usage page after launch.

## Files

- `wrangler.jsonc`: Worker, assets, container (Durable Object scheduling), routes for
  `elmhood.com` and `www.elmhood.com` (www redirects to the apex in `src/worker.ts`).
- `src/worker.ts`: routing, container start, health wait, sleep timeout, secret pass-through, `/api/join`.
- `src/players.ts`: players and sessions in D1 (tables made on first use).
- `set-up-accounts.sh`, `set-name-blocklist.sh`: the D1 database and `JOIN_KEY`; the private name blocklist.
- `set-github-token.sh`: the `GITHUB_TOKEN` secret that mirrors notes to GitHub issues.
- `Dockerfile`, `build.sh`: image and build. `bin/` is build output (git-ignored).
