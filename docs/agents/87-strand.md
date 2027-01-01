# 87. The secret portal and the beach on Menorca (core area `menorca`)

A player's wish: a portal in the wood that nobody is told of. **It is secret in the game**: no news, no map mark, no search, no place, no help, no sign, but three hints: a light in the sky, seen from one lookout tower, and, for who walks in the wood, a deep pulse and a soft glow within 60 m. This file may tell of it; the game may not (`secret.test.ts` looks for it in what the game lists).

| What | Where |
|---|---|
| Where both portals are, who gets to see the one in the wood (`Walked`), the beach's ground and how far one may go there, the waves' clock (pure, tested) | `apps/client/src/strand/place.ts` |
| The prompt, the press, "where one is" for the map (`mapSpot`); nobody's place told while they are on the beach (`unseenThere`, on every roster) | `strand/state.ts`, `unseen.ts` |
| The portal in the wood coming and going, the way there and home, the summer sun | `strand/Strand.tsx`; the arch itself `arch.ts` |
| The beach, a chunk of its own: sand, cliffs, wall, pines, colliders, the sea's level | `strand/beach.ts`; the sea's material `sea.ts`; the waves and birds one hears `surf.ts` |
| The song, a rumba of our own: how it is made (`song.md`, `song.py`); round after round with a few seconds' rest, by the shared clock (`roundAt`, `radio/inStep.ts`), so all on the beach are at the same place in it and nobody's coming starts it again; played from the man at the synth: faint and dull as one comes out, louder and clearer as one walks up to him (`songAt`, `songClear`) | `strand/singer.ts` |
| The bodega of palm leaves, its board with what it sells ("Makrill 50 kr/kg"), its stools, the loungers and parasols (players' wishes): where they stand, the seats (`room/strand/<n>`, the ordinary seats of section 52, so the server settles whose each is and all see who sits), his hands on the beat (pure, tested); drawing them | `strand/lido.ts`; `strand/bodega.ts` |
| The man at the synth: plays while the song is on, waves between | `strand/keysMan.ts` |
| The light in the sky over the wood (a player's wish, so that one gets curious): only from the deck of the southern lookout tower and the top of its stairs, 270 m off, by day too, less in fog; no text tells of it | `strand/glow.ts` |
| The deep pulse in the wood (a player's wish: one walked past the portal): from `RING` in, for who has walked there only, louder and quicker the nearer, from the side it is on | `strand/hum.ts` |
| The glow it stands in (a player's wish: it came up out of the ground right before one, which was hard): fades up from 56 m, all of it at 36 m (`shine`), breathes with the pulse, less by day; two additive pictures, no lamp | `strand/halo.ts` |
| How many have found the way here, each player once, guests too: asked for only as one arrives (`POST /api/found`, no GET), shown on a sign on the beach, with which one the player was. A player who is gone still counts, but not who it was. Without accounts, no sign | `packages/protocol/src/found.ts`, `deploy/cloudflare/src/found.ts` (D1 `found`), `strand/found.ts`; test `tools/scripts/found.test.ts` |
| "Välkommen till Menorca": a sign that always stands straight ahead as one comes out, high enough to walk under | `strand/beach.ts` (`WELCOME_AT`) |
| The sun hat and the glass of soda, on everybody who is on the beach | `strand/sunGear.ts`, made by `kuller/avatar.ts` |

- **The wood**: tile `-5_-18`, some 8 m inside the kommun's border, east of the brook (it is light ground, so no tile's folder). `GLADE` is a glade 28 m wide with two gaps to see it through, north and towards the southern lookout tower: no trees or undergrowth there (`lightWork.ts`); it paints nothing.
- **Who sees it**: one who has come in along the ground over 60 m from it (`RING`), from 56 m; it fades in where it stands. Whoever jumps or flies there sees nothing until they have gone 25 m on the ground (`ON_FOOT`) or been out over the ring and come in again (before, only the latter: who jumped in by the map could walk about there and never see it). A reload keeps it, a link (`?pos=`) doesn't.
- **The beach** is a 250 m square at tile `+0_-96`, 16 km south of the kommun: ordinary coordinates, so the network, voices, walking and swimming work as anywhere, and those on it see each other. `pastBorder` answers with the beach's own end there; `outside` is still the kommun's.
- **Everything the beach changes goes by where one is** (`onStrand`), each frame: hat, glass, hour, season, weather. So whichever way one leaves, all is as it was, and no message of the protocol knows of it.
- **The way home** is an airport's: a portal by the water with a sign, seen as one arrives (`SHORE`), and a line that points it out after some seconds. One lands at Möcklanda, Älmhults flygfält (`FIELD_OUT`), not in the wood: that portal is to be walked to again.
- A page loaded again on the beach starts by the portal in the wood (`savePosition`).
- The player is looked at five times a second, and who runs goes farther than the portal is deep in that time: both portals ask whether one has gone through since the last look too (`passed`).
- The beach's file is fetched as the portal shows, so going through works without the network.
- To look at it: `?pos=-1004.5,4357,3.14`, then walk south some 60 m. For the count, run both servers with `JOIN_KEY=dev`.
- `place.ts` is read by the light worker, and in dev a change to it restarts Vite.
