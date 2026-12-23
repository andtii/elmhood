# 11. Commuters (core area `commuters`)

| What | Where |
|---|---|
| Who travels when, and where each one is at a moment (pure, tested) | `apps/client/src/commuters/schedule.ts` |
| Drawing them as Kuller figures near the player | `apps/client/src/commuters/Commuters.tsx` |
| Their walking routes, per tile (found by path, plain data) | `town/tiles/<id>/commuters.ts` exporting `commuterRoutes(heightAt)` |

- Like trains and deer, commuters are not network entities: every client derives the same people from the shared timetable, the routes and the server clock.
- People get off stopping trains and walk from the platform over the footbridge to the IKEA side, and come back to wait for their train in the afternoon. People who live in town walk from the square. Rush hours (Swedish time, weekdays): 06–09 arriving, 15:30–17 leaving. At weekends there are a fifth as many.
- A route gives `platform` (a stop in `town/rail.gen.json`, or null for town), `wait` (a line on the platform), `pts` (`[x, y, z]` feet positions from the platform to the work end) and `weight`.
- The townsfolk who wander the streets and squares are the Kuller villagers (`core/kuller-bybor`), not this layer.
- Commuters near the player are solid, the size of a player: you bump into them (section 13).
- Dev: `?commuters=7.5` pretends it is always 07:30 on a weekday (`16.25` for the evening). Add `&train=oresund,1,S,10,90` to get a stopping train to watch.
