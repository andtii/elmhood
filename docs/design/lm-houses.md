# Houses OSM lacks, from Lantmäteriet

In Liatorp OpenStreetMap has drawn only 65 of some 530 buildings: whole streets were empty. Lantmäteriet's Byggnad has them all. This adds those OSM lacks and leaves
OSM's own buildings alone, hand-made ones included.

| What | Where |
|---|---|
| Fetching Byggnad for Älmhults kommun (`pnpm run fetch lm-houses`, with the login in `server/.env`) | `tools/pipeline/src/fetch-lm-houses.ts`, to `data/raw/lm/byggnad/` (ignored by git) |
| Which ones OSM lacks, their outline, kind and id (pure, tested) | `tools/pipeline/src/lm-houses.ts` |
| Writing a town's `town/areas/<key>/houses.gen.json` (`pnpm build-lm-houses Liatorp`) | `tools/pipeline/src/build-lm-houses.ts` |
| Adding them to the town's tiles, among OSM's buildings | `tools/pipeline/src/build.ts` |

## What is in this repository

An outline to the decimetre, in our own metres; what the building is, in OSM's words (`garage`, `detached`, …); and
an id made of where it stands (`lm<x>_<z>`, the middle of its box in decimetres). Never a property's name, an owner,
their ids or any other field: `build-lm-houses.ts` reads three columns only, and a test holds the committed files
to these three fields. The raw files stay on the machine that fetched them. The credit on the screen
(`apps/client/src/credits.ts`) names it: "Markhöjdmodell, Byggnad och Laserdata skog © Lantmäteriet,
bearbetade, CC BY 4.0".

## Which ones

- At most 12 % of it lies in an OSM building: a house OSM has drawn a metre or two off is the same house, a shed
  that touches one is not.
- Not one that OSM has drawn metres off: an OSM building that stands where Lantmäteriet has none, with one of
  theirs of much the same size right beside it (middles within 6 m), is that one.
- At least 6 m², inside the town's box.
- Not on a street or a track. OSM's street and their house then disagree about a place, and a car would drive
  through the house. A drive may end in one: that is its garage.
- What stands over the pumps of a petrol station is a `roof`, open below.

Heights, storeys and roofs are what the game gives an OSM building of the same kind that says nothing about itself.
Measured ones come with the laser data.

## Adding a town

```sh
pnpm run fetch --area Diö osm && pnpm run fetch lm-houses
pnpm build-lm-houses Diö
pnpm build-tile --area Diö
pnpm run fetch --area Diö places && pnpm build-places --area Diö
pnpm build-streets --area Diö        # after the places: it paves before their doors
```

`build-places` moves shops and schools into buildings that weren't there, `build-streets` gives the new garages
their parked cars. When somebody draws one of these houses in OSM, running the same again drops ours.
