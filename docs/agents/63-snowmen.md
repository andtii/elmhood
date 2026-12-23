# 63. Snowmen (core area `snowmen`)

From November to March a few of the townsfolk walk the town as snowmen and now and then throw a gentle snowball at the player.

| What | Where |
|---|---|
| Who is a snowman (about one resident in 40, never one on a bicycle or with company), the season, whom they may throw at, when, and the ball's arc and touch (pure, tested) | `apps/client/src/snowmen/rules.ts` |
| The snowmen near the player as the townsfolk hand them over, and when one begins a throw | `apps/client/src/snowmen/state.ts`, called from `townsfolk/Townsfolk.tsx` |
| The model: three balls of snow, coal, a carrot, stick arms, a knitted scarf and hat in the resident's colours | `apps/client/src/snowmen/model.ts` |
| Drawing them, the throwing arm, the balls in the air and the puffs; the splat on the screen; the soft sounds | `apps/client/src/snowmen/Snowmen.tsx`, `splat.ts`, `sound.ts` |

- **They are townsfolk** (section 27): the same walks, the same places on every client; only the drawing is a snowman's (none of their voices either). Who is one follows from the resident's number, so everyone sees the same snowmen; a handful are out at a time.
- **The season** is the lit track's ski season (section 48, `skiSeason`: November to March by the town's date, whatever the weather), so it holds also on a green December day; the snow on the ground stays the weather's.
- **Throwing is each client's own**, at its own player, like the animals' reactions (section 10): nothing is sent, nobody else sees the ball. A snowman throws only at somebody on foot (walking, standing, an emote; not skiing, skating, on a pulka, a bicycle, a board, in a bus or a train, seated, flying), outdoors, not in a game, 4..15 m off, no more than 2 m higher or lower, in front of it. It waits a few seconds after the player comes near, then 15..30 s; no snowman throws within 7 s of another's throw, 20 s after a hit. It stops and turns to the player as for a wave (`e.wave` in `Townsfolk.tsx`), winds up and lets go of the ball in a soft arc; half of the throws are meant to miss.
- **A hit does nothing but show**: a puff of snow, a white splat on the screen's side the ball came from that melts in a second and a half, a soft "pof" on the soundscape's bus (section 26). No harm, no push.
- Dev, in any build: `?snowmen=on` or `?snowmen=off` holds the season whatever the date (`?date=2027-01-15` shows it too). `?probe=1` adds `__elmhood.snowmen()`.
- No celebrations: ordinary winter snowmen.
