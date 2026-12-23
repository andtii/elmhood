# 76. The hot-air balloon (core area `balloon`)

A balloon over the middle of town, the first Saturday of every month, a flight every half hour from 10 to 20 (issue #682). Design, with what was measured: `docs/design/balloon.md`.

| What | Where |
|---|---|
| Which days it flies, when each flight goes (`vehicles/flights.ts`, the jump plane's too), its three ways and where it is at a moment, the burner, and what weather it stays down in (pure, tested on the town's own houses and trees) | `apps/client/src/balloon/flight.ts` |
| The basket: what is solid of it, its gate, how many it has room for (pure) | `apps/client/src/balloon/plan.ts` |
| Riding it, and what is said on its field; tested in a Rapier world | `apps/client/src/balloon/riding.ts`, on `vehicles/deck.ts` |
| Drawing it: the envelope lit from inside, the basket, packed on other days; its sign | `apps/client/src/balloon/model.ts`, `Balloon.tsx` |
| Its burner, and the town fainter the higher one is; its mark on the map, with when it flies | `ambience/town.ts` (`burnerSound`, `aloft`); `balloonPoi` in `map/pois.ts` |

- **By the shared clock**, as the boat: everybody sees it in the same place, and nothing about it is sent. A rider says `aboard`, so the others draw them where they stand in it.
- **Whoever is in it stays in it** until it is down: the gate is shut, the edge is solid far over what is drawn, and a page that stood still finds them where they stood. A place in it isn't saved: a reload wakes on the field.
- It has room for eight, but only the gate says so: with nobody on the server counting, a ninth may slip in, and is never put out.
- Called off for wind, thunder, fog, heavy rain or snow in the forecast's hours (`badWeather`), before it goes and never in the air. The sign says why.
- After a change to a way or a new tall thing in town: `flight.test.ts` says what it comes too near.
- Dev, in any build: `?balloon=<min>` makes every day a flying day, the timetable so many minutes on. `?probe=1` adds `__elmhood.balloon()`. Try `?balloon=0&pos=-336,-412,-1.57`.
