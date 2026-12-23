# The refuse truck on collection day (lane core/refuse-truck; T-683)

The bins already stand out by the road the evening before collection and go home in the afternoon (`places/routine.ts`), but nobody comes. A truck comes: one in each town, on weekdays, along the streets whose day it is.

## What there is to do in a day

Counted on the tiles as the game has them, with today's rule for which day a neighbourhood has (500 m squares).

| | Homes with bins | Mon | Tue | Wed | Thu | Fri |
|---|---|---|---|---|---|---|
| Älmhult, homes | 2248 | 577 | 263 | 244 | 787 | 377 |
| Älmhult, km of street with bins | 61 | 14.9 | 7.8 | 8.1 | 21.0 | 9.2 |
| Diö, homes | 309 | 110 | 69 | 78 | 0 | 52 |
| Liatorp, homes | 172 | 6 | 12 | 19 | 18 | 117 |

- One truck is enough. At some 12 s a home Thursday's emptying takes 2.6 h, and the driving comes on top. It starts at 07:00 and must be done by 14:00, when the first bins go home. A test holds that. As made, Thursday's is 76 km and done just before one. The other towns' take a quarter of an hour to an hour and a quarter, so they start at 11:00, when more are up to see them.
- A town with no bins on a day has no truck that day.
- **972 of Älmhult's 2248 homes are in streets one can't drive through** (128 of 309 in Diö). The truck must back there, or it misses nearly half of the bins.

## The way

- **A timetable like a bus's.** The way and the times are a `BusTimetable` of one trip a day: the stops are where it empties, a few homes at a time, and have no names. So `packages/buses` works out where it is from the shared clock, the same on every page and on the server, and nothing is sent. It has a file of its own, so no board, sign or ride knows of it.
- **Made ahead** by a script (`pnpm refuse`), from the bins, the road graph and `busroads.ts` (lanes, `bend`, the kerbs). It takes the nearest street not yet done, over the graph, and comes in and leaves by a road out of town, unseen. It keeps 2.5 m of truck clear of every wall, fence, hedge, parked car, lamp, sign and mailbox: a little aside where that is enough, else another way. Of 3084 homes it misses 22, in streets it can't get into so. A test fails when more than a few homes, or things in its way, have come since.
- **Backing.** A shape gets an optional list of the stretches driven tail first. `placeBus` then has the axles the other way round and goes straight on past the turning point, where the way folds. It drives past the mouth, backs in to the last home and empties on the way out. A shape without the list, so every bus, is worked out exactly as before.
- Its dates are every weekday from the clock, not a list that runs out. On a day off (`dayOff`, as the post) there is no truck, and no bins are out for it.

## Which bins

Those that `binOut` has out that day, one a home. The way's file says which homes the truck comes to and at which stop, so each has its turn of six seconds by the shared clock: the bin rolls to the lift at the back, goes up and over with its lid open, is shaken, comes down and rolls back. Then it stands a little askew with its lid not quite shut, until it goes home in the afternoon as before. It stops anew for homes more than 6 m apart, so that the bin has only a few metres to roll.

Nobody walks beside the truck: the bins roll by themselves.

## What it looks like

A truck of our own: a white cab, a plain green body with a loader at the back, orange lights that turn while it works. **No firm's name, colours or marks.** Drawn by the cars' and buses' `Fleet` and material. It is solid near the player as a bus is. It beeps when it backs.

## How the server's cars see it

By `packages/buses/src/road.ts` and `server/src/busroad.velt`: `BusRoad` has the truck's timetable as a second one to look in, and cars keep behind it and wait. Before it backs into a street the cars after it are held a truck's length and more farther behind, so that it has room to. Only in Älmhult, as with the buses. The setting that turns the buses off in traffic turns this off too.

A long queue behind a truck that stops every 30 m would be a nuisance, so `traffic-soak.ts` runs a Thursday morning first: no car may stand longer than it may today. If one does, the truck draws in to the kerb where the street is wide enough, before anything else is tried.

## What it costs

| | |
|---|---|
| The page | nothing without a truck in the town. With one: one place a frame, one or two draw calls near it, its model made when it first comes near |
| To fetch | the day's way, at most 61 kB compressed (Älmhult's Thursday), once the player stands, only in that town on a weekday between seven and three |
| To make ready | 50 ms of a desktop's time for the longest, so in a worker |
| The server | two more places a tick, worked out twice a second |
| Messages | none |

## In three pull requests

1. The script, the ways, the model, and the truck drawn and solid, with backing. No change to the server.
2. The server's cars see it, after the soak.
3. The bins: emptied when it has passed, then lifted at the back while one looks.

## Known limits

- Like a bus it brakes for nobody. Somebody in its way is pushed gently aside. It backs at walking pace, and beeps, and while it backs it isn't solid: it goes through whoever stays there, so nobody is pressed against the end of a street.
- Where a street in the country has nowhere to turn it backs a long way (650 m by Virestad).
- The hours, the pace, the order of the streets and the look are made up. The real ones are in no open data.
