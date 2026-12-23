# Tile +1_-4: the 9-hole Älmhult Discgolfpark, Radhusvägen's south end, Dalgatan and Östergatan

## The disc golf course

Nothing here is placed by hand in this tile. The parts of the disc golf course that stand in it are drawn by the client (`apps/client/src/discgolf/course/`, AGENTS.md section 36) from the holes in tile +2_-3's `games.json`. Of the 9-hole course: the tee of hole 5 with its hole sign, and the baskets of holes 2, 3 and 4.

The sources (the club's course maps and hole signs, UDisc), how the holes were placed and what is guessed are in tile +2_-3's `refs.md`.

The client also keeps the pipeline's scattered forest trees off the fairways, tees and baskets here. Trees mapped in OSM stay.

## Known gaps

- The forest is the pipeline's generic fill, so the trees along a fairway are not the real ones.

# Radhusvägen

How the houses look is in `looks.ts`: one line a house, and for the terrace what each piece of it has of its own (`each`),
from the left as seen from the street.

## Sources

- Google Street View, looked at in the browser on 2026-12-22 from Radhusvägen and the corner of Neptunusgatan: pictures
  from May 2026. Nothing was downloaded, traced or committed (AGENTS.md, section 5). Colours and lengths are by eye.
- Outlines: OpenStreetMap. Walls' heights, roofs' heights and ridges: Lantmäteriet's laser, where it could measure.

## Seen

| Building | What it is |
|---|---|
| `w1409339859` | White boards, a steep hipped roof with a wide dormer, an oak-brown door |
| `w1409242429` | White-painted brick over a cellar, near-black tiles, three roof windows, a brown door up seven steps |
| `w1409242426` | The flat-roofed carport of grey boards between two villas |
| `w1409339855` | Pale grey render, blue-grey roof, a small tiled roof on posts over the door |
| `w1409242431` | Dark grey render, orange-red tiles, dark red awnings, a red door |
| `w1409242432` | White, black tiles, boards under the wide window, a black-green door |
| `w1409339860` | Orange-red brick under a flat roof, an angled plan, a black door in a corner |
| `w1409339851`, `…857` | Two of a kind: a storey and a half, brick, pale grey the one and yellow the other |
| `w1409339850` | Red brick, black tiles, black boards in the gable, a white door |
| `w1409339861` | One storey, red-brown brick, blue-black roof, on a bank behind stone and hedge |
| `w1409241344` | The terrace on the west side: five homes, orange-red brick, red tiles, two or three roof windows each |
| `w1409347784`, `…783`, `…782`, `…781`, `…780`, `…779`, `…778`, `…785` | The southern terrace from the south, stepped back home by home: white boards, lying or standing, almost flat roofs with a dark edge, a garage in the cellar at the right end; the first has its garage beside it, the last a bent fence round the corner |
| `w1409347777` | The black boarded outbuilding at its north end |
| `w1409241345`–`347`, `lm3959_8292`, `w1409241339`, `…340` | The terraces' carports |

## The gardens towards the street

| Building | Along the street | Drive | In front of the house |
|---|---|---|---|
| `w1409339859` | grey-white fence of lying boards 0.9 m | before the door, 3 m, setts | lawn, two old pruned fruit trees |
| `w1409242429` | brown rail fence 1.1 m | south side, 3.3 m, gravel | lawn, a gravel path to the steps, a broad tree |
| `w1409339855` | a row of yellow-green shrubs 1.3 m | north side, 4 m, asphalt | lawn, slabs to the door |
| `w1409242431` | pale blue-grey board fence 1 m | north side, 3 m, gravel | lawn, two small trees |
| `w1409242432` | black picket fence 0.9 m | north side, 3 m, slabs | lawn, five clipped bushes along the wall |
| `w1409339860` | clipped hedge 2.4 m | north side, 7.5 m, asphalt | paved court; the garden is hidden |
| `w1409339851` | black iron fence 1.3 m, along both sides too | from the lane behind | lawn, a paved path, an ivy cone, a red maple |
| `w1409339857` | purple and green hedge 1.1 m | north side, 4 m, asphalt | lawn, a small fruit tree |
| `w1409339850` | limestone wall 0.5 m, a thin hedge behind | north side, 4 m, asphalt | lawn, a dark red flowering tree |
| `w1409339861` | limestone wall 0.7 m, a hedge on the bank behind | north side, 5 m, asphalt | lawn behind the hedge |
| `w1409241344` | from the south: dark picket fence, tall hedge, grey board fence, block wall, tall hedges | each home's own | lawn, paving, a tall conifer at the third |
| the southern terrace | from the south: hedge round the corner 1.2 m, clipped hedges 1–1.5 m (`…779`'s 2.4 m), at `…785` a rail fence with braces 0.9 m | each home's own at its right end, asphalt, down to the garage; `…784`'s forecourt is paved | small lawns; a birch at `…783`, a tall conifer at `…780`, a weeping tree at `…785` |

## Different from life

- `w1409241344` is cut into six pieces where its back steps, about 5 m north of the walls between its five homes, so windows,
  doors and gardens stand where they were seen (each piece's street begins with the end of the home to the south) but roof windows are a little off. The sixth piece is the lower roof at the north end.
- The carports before the terrace have their long board wall to the neighbour, no more; the third home's (`lm3959_8292`) has its colours by the fourth's, which it was like. The fourth home's solar panels stand in two groups round its roof windows, how many wasn't counted: here one field of eight beside them. The one under the roof at the south end is a dark leaf.
- `w1409339861`'s front is white in its southern half.
- `w1409242432`'s black shutters are left out. The sun rooms on the south gables of `w1409339857` (green boards to 1.2 m, glass over them) and `…850` (white frames, a dark flat roof) come 3 m out, as seen from
  the street; how long they are and where along the wall they stand is the game's own.
- `w1409339859`'s two windows and round window in the dormer are the generator's own.
- The southern terrace's drives slope less, so the garage doors stand a little higher.
- The villas' garages and sheds have their colours and doors: `w1409242428` (`…9859`'s), `w1409242427` (`…2429`'s), `w1409242423` (`…2432`'s), `w1409347788` (`…851`'s), `…789` (`…857`'s), `…790` (`…850`'s). How wide the doors are and where on the wall is by eye. `w1409347791`, `w1409242424` and `…425` were not seen.
- The filler spruce in front of `w1409242431` is taken away (`clearings.ts`): an open lawn in life.
- Trims and doors take the nearest of the shared palettes.

## Guessed

- That `w1409242426`, 16 m deep, is all carport.
- The terrace's second and fifth front doors, and everything but the roof at its north end.
- How far each stretch of a garden's edge runs, and the sizes of trees and shrubs.

## Not seen from the street: a photo would tell

- `w1409347779`'s front and garage, behind its hedge, and how the way in to `…785` goes from the lane.
- The backs of all of them, and most side walls.
- The left half of `w1409339850`'s front and the right half of `w1409339861`'s and `…860`'s, behind hedges and trees.

# Dalgatan

Houses with rooms in the roof over a cellar, as north of here (tile +1_-3): the east side with the long side to the street,
the west side with the gables to it.

## Sources

- Google Street View, looked at in the browser on 2026-12-22 from Dalgatan: pictures from May 2026. Nothing was downloaded,
  traced or committed (AGENTS.md, section 5). Colours and lengths are by eye.
- Outlines: OpenStreetMap. Walls' and roofs' heights: Lantmäteriet's laser for `w1409229447`, and in part for `w1409229448` and
  `w1409229449`, whose walls it took lower than they are seen; the others by eye.

## Seen

| Building | What it is |
|---|---|
| `w1409229448`, garage `w1409239440` | The east side from the north: pale yellow render, dark tiles, a white door in the middle; the garage of yellow boards under a flat roof |
| `w1409229447`, garage `w1409239441` | Red-orange brick, dark grey tiles, black trim, a varnished wooden door; the garage black |
| `w1409229449` | Whitish brick, grey boards in the gables, brown tiles; the garage built on at the back |
| `w1409229451`, garage `w1409239442` | White brick, dark grey tiles, a black door |
| `w1409229452`, garage `w1409239443` | White brick, black boards in the gables, red-brown tiles, a gabled porch on dark posts |
| `w1409228006` | The west side from the north: white render, red tiles, a tall window alone in the gable, a blue door in the north wall |
| `w1409228007`, carport `w1409228008` | Pale brick, pale boards in the gable, black-grey tiles, a wide dormer and a white porch to the south |

## The gardens towards the street

| Building | Along the street | Drive | In front of the house |
|---|---|---|---|
| `w1409229448` | low mossy concrete wall 0.3 m, a gap for the path | north side, 4 m, gravel | lawn, slabs to the steps, a pollarded tree |
| `w1409229447` | hedge 1.2 m with a gap | north side, 4.5 m, gravel | lawn, slabs to the steps, clipped bushes, a lilac |
| `w1409229449` | grey board fence 1.3 m with a gap | north side, 7 m, asphalt | lawn, hedges along both sides |
| `w1409229451` | hedge 1.1 m | north side, 7.5 m, gravel | shrubs and lawn, two pollarded trees |
| `w1409229452` | open lawn | north side, 6 m, asphalt | a small tree, a round shrub, white pickets to the south |
| `w1409228006` | open lawn, a tall thuja hedge to the south | north side, gravel | a fruit tree |
| `w1409228007` | white fence of two lying boards 0.8 m, a gap south of the house | north side, 3.5 m, asphalt | lawn, a magnolia, a fruit tree |

## Different from life

- `w1409229448`'s screen of lying boards from its south corner, 3 m high and 4 m long, is of upright boards here, its colour a guess. The glazed rooms at the backs are left out: how large they are
  couldn't be seen. Every flight's railing is of straight iron tubes on both sides, also where one was seen on one side only, or of boards (`w1409347793`).
- The asphalt before `w1409229452`, where a lawn is in life, lies in tile +0_-4 and goes when that tile's houses are done.
- `w1409229451`'s hedge ends 2 m before the neighbour's drive: the plots are cut a little differently here.

## Guessed

- `w1409228007`'s door: it is under the porch, out of sight; its place and colour are a guess.
- The walk from the drive to `w1409229451`'s steps: the way there is behind the planting.
- On Radhusvägen: a paved walk from the drive to the doors of `w1409339857` and `w1409242432`, and a gap in `w1409347785`'s fence with slabs to its door.
- How far each stretch of a garden's edge runs, and the sizes of trees and shrubs.

## Not seen from the street: a photo would tell

- The backs of all of them, and the south walls of `w1409229447`, `…448` and `…452`.

# Östergatan

The west side's southern eight, as north of here (tile +1_-3): houses with rooms in the roof over a cellar, all with the long side to the street.

## Sources

- Google Street View, looked at in the browser on 2026-12-22 from Östergatan and the corner of Elmiers väg: pictures from
  May 2026. Nothing was downloaded, traced or committed (AGENTS.md, section 5). Colours and lengths are by eye.
- Outlines: OpenStreetMap. Walls' and roofs' heights: Lantmäteriet's laser, but for `w1409527511`, `w1409527509` and
  `w1409231336`, which are by eye.

## Seen

| Building | What it is |
|---|---|
| `w1409527513` | From the north: yellow brick, near-black tiles, a white door under a small flat roof on posts |
| `w1409347775`, garage `w1409347798` | White-painted brick, black boards in the gable and round the wide dormer, brown tiles, a gabled porch; the garage of white boards |
| `w1409347776`, shed `w1409347799` | Yellow brick, glossy black tiles, a white door under a thin canopy; the shed black |
| `w1409527511` | Strong blue standing boards, white trim, dark tiles, a gabled porch |
| `w1409347793`, garage `w1409347800` | Pale painted brick, red-brown tiles, a white door under a canopy; the garage of dark brown boards |
| `w1409527509`, garage `w1409347792` | Yellow brick, dark grey tiles, a dark wooden door in the north gable under a balcony; a low wing to the south; the garage of white brick under a flat roof |
| `w1409231336`, garage `w1409231334` | Light grey standing boards, black tiles, a small dormer, a gabled white porch; the garage of grey boards |
| `w1409231335`, garage `w1409239437` | White lying boards, black tiles, a small dormer, the door in the north gable; a garage in the cellar and a black one behind |

## The gardens towards the street

| Building | Along the street | Drive | In front of the house |
|---|---|---|---|
| `w1409527513` | brown-grey rail fence on a low stone wall 0.9 m | north side, 6 m, gravel | lawn, a small birch, a rhododendron |
| `w1409347775` | black ornamental fence 1 m, a hedge 1.7 m along the south side | north side, 5 m, asphalt, with 2 m of paving beside it | lawn, a shrub |
| `w1409347776` | black rail fence 0.8 m on both sides of the drive | north side, 4 m, asphalt | lawn, young trees |
| `w1409527511` | grey rail fence 0.8 m on both sides of the drive | north side, 3.5 m, gravel | lawn, a lilac |
| `w1409347793` | grey-brown board fence 0.7 m on both sides of the drive | north side, 4 m, gravel | lawn, a yellow-green shrub |
| `w1409527509` | clipped hedge 1.8 m | north side, 6 m, gravel | lawn, two tall columnar conifers |
| `w1409231336` | brown-grey picket fence 0.9 m with a gate of upright boards before the door, 0.7 m high (May 2026) | south side, 4 m, gravel | lawn, a slab path, three shrubs |
| `w1409231335` | black picket fence 0.75 m, along the side street too | north side, 7 m, gravel | lawn, a large shrub |

## Different from life

- `w1409231336`'s ridge is 3.3 m higher than the laser has it: a steep roof was seen with a window in its gable some 4.2 to 5.6 m up, over where the
  laser puts the ridge, so walls and roof go by eye.
- `w1409347775`'s balcony is set into its gable, here it stands out from it; the glazed roof over `w1409231336`'s is left out.
- `w1409527513`'s wing yellow boards and `w1409527509`'s wing blue-grey boards: here all
  walls are as the front.
- `w1409527509`'s picket fence before its hedge, and the block piers at the drives are left out.
- The garage door in `w1409231335`'s cellar is drawn as a wide door, or the drive would go to it.
- `w1409527513`'s drive lies in the next tile and isn't laid: a slab path goes from the street to its steps instead.
- `w1409347776`'s shed has an open roof beside it, left out.

## Guessed

- `w1409347775`'s garage: that it is the building the map has there, and that its dark opening is a gate.
- How wide `w1409231334`'s opening is; a dark gate stands for it.
- `w1409239437`'s and `w1409527509`'s garage doors' places in their walls.
- `w1409527509`'s door stands 0.4 m nearer the street than judged by eye: the garage is 0.5 m from that wall, and its steps need the room.
- That a paved walk leads from each drive to the steps where the picture shows only that one goes that way.
- How far each stretch of a garden's edge runs, and the sizes of trees and shrubs.

## Not seen from the street: a photo would tell

- The backs of all of them, `w1409347775`'s north gable and `w1409347776`'s south gable.
- How one drives to the garage in `w1409231335`'s cellar.

# Östra Gölshultsvägen, by Elmiers väg

- Google Street View, looked at in the browser on 2026-12-22: pictures from May 2026. Nothing was downloaded, traced or committed.
- `w1409192415`, carport `w1409192416`: cream-yellow render, dark brown-black tiles, a dormer and the door in the slope and wall to the
  north under a small roof, a grey concrete wall along the street, the drive south of the house; the carport of cream boards, open.
- `w1409192413`: one low storey, white brick and boards, near-black tiles with deep black boards at the eaves, an angled plan with a wide
  open carport to the south-west and a round window in the wing beside it; a hedge, open lawn, a very large tree.
- Different from life: the round window is square, the carport's arches straight and its roof the house's own, not flat; the flagpole and the
  white pergola are left out.
- `w1409192415`'s eaves and ridge go by eye, not by the laser: it took the walls 1.6 m higher than they are seen (its dormer, likely).
- Guessed: that the carport `w1409192416` has boards on all sides but the front, where `w1409192415`'s door is in its wall, `w1409192413`'s front door (a glazed one in the wing stands for it), how deep
  `w1409229451`'s veranda and the terrace's southernmost carport go.
- Not seen: their backs, and `w1409192413`'s wall with the front door.
