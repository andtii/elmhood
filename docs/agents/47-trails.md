# 47. Trails on the map (core area `trails`)

The kommun's hiking trails and running tracks, on the town map behind its 🥾 button.

| What | Where |
|---|---|
| Fetching them: OpenStreetMap's route relations in Älmhults kommun (out of the extract, section 8) and Naturvårdsverket's trail register (WFS, CC0), one request, into `data/raw/trails/` (not committed) | `pnpm fetch-trails [--force]` (`tools/pipeline/src/fetch-trails.ts`) |
| Reading both, names a person would say, colours from the marking, one trail where both have it, cut at the region's edge (pure, tested) | `tools/pipeline/src/trails.ts` |
| `town/trails.gen.json`: one trail per line (id, name, kind `led` or `spår`, colour, length, source, lines in whole world metres), deterministic | `pnpm build-trails` (`build-trails.ts`) |
| On the map: drawn over the region's picture and the towns' maps, under the labels; a tap on one is the tapped spot (section 19), its card naming the trail with its length (`🥾 Älmetrailen · 2,8 km`), with "Hoppa hit" where there is ground and without where there isn't; picking and the card's words are pure, tested | `apps/client/src/map/trails.ts`; the button and the hooks in `Map.tsx` |
| Taxås by Möckeln (a player's wish): its three trails trodden on the light ground, as ways of kind `path` the cells lay like their roads, cut at the ground, no trees on them (`TAXAS_TRAILS`: another reserve's trails are its ids there and an area; the farms, pastures and cars know nothing of them) | `apps/client/src/world/light/trailWays.ts`, `lightJob.ts` |
| What stands there: the railing on the klint (no stairs down: there are none), tables and a bench (seats), the old harbour's pier, the stone cist, the board, a post with the trail's colour every 55 m; its mark on the map; no trees in the view from it over Möckeln (`VIEW`, a fan down to the shore) | `apps/client/src/taxas/` (`places.ts` where and from what source, `model.ts` pure, tested, `Taxas.tsx`) |

- **Taxås**: what there is comes from Länsstyrelsen's management plan (2023); it names no fireplace, so there is none (and fires are forbidden). Where exactly on the trails things stand is judged from the ground.
- The file is fetched the first time the map shows the trails (about 32 kB, 12 kB compressed), never before. The trails are cut at the region's edge (`clipTrails`), so the map, which is the region's, shows all of what is kept; a trail wholly outside it is left out. Its length is still the whole trail's.
- A register trail that runs within 30 m of an OpenStreetMap one for 60 % of its points is the same trail and is left out. A name OpenStreetMap has in English is put in Swedish (`tidyOsmName`); the register's generic "Vandringsled (Längd: …)" becomes its reserve and its marking ("Taxås, orange led").
- Many of the kommun's trails (Naturkartan has them all) are in neither source: Östra Möckelnleden, Råshult's paths, Majtorpsrundan, the lit tracks (Haganäs, Liatorp, Häradsbäck) and others. Klöxhultsrundan (section 48) and Skånerundan (`SKANERUNDAN` in `lit.ts`: the lit track and the loop south of it, 4.4 km) are routed over OpenStreetMap's paths, which has their paths but not their names. Skånerundan's path is in the map's picture too beyond the town's own map (`TRAIL_PATHS` in `tools/scripts/countrymap.ts`). Naturkartan's data has no open licence, so it isn't used: map a missing trail in OpenStreetMap (a `route=hiking` relation, or `route=fitness_trail` for a lit track), then `pnpm fetch-trails --force` and `pnpm build-trails`.
- Refresh a few times a year at most; both servers are public and shared.
