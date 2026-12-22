# Tile +1_-4: the 9-hole Älmhult Discgolfpark, Radhusvägen's south end and Dalgatan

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
| `w1409241345`–`347`, `w1409241339`, `…340` | The terraces' carports |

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

- `w1409241344` is cut into six pieces where its back steps, about 5 m north of the walls between its five homes, so windows
  and doors stand where they were seen but gardens and roof windows are a little off. The sixth piece is the lower roof at the north end.
- The carports before the terrace are roofs on posts, without their board walls; the third home's, which the map lacks, and the solar panels are left out. The one under the roof at the south end is a dark leaf.
- `w1409242429` and `w1409242431` have red-brown brick gables: here all walls are as the front. `w1409339861`'s front is white in its southern half.
- `w1409339857`'s and `…850`'s sun rooms on the south gables, `w1409242429`'s balcony in the gable and `w1409242432`'s black shutters are left out.
- `w1409339859`'s two windows and round window in the dormer are the generator's own.
- The southern terrace's side walls, where each home steps out before the next, are white brick: here they are boards. The drives slope less, so the garage doors stand a little higher.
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

- `w1409229451`'s door and window stand in a recess under the roof, behind a black railing: here they are in the wall, with steps.
- `w1409229448`'s board screen by its south corner, the glazed rooms at the backs, `w1409229447`'s balcony in the south gable and
  the steps' railings are left out.
- The asphalt before `w1409229452`, where a lawn is in life, lies in tile +0_-4 and goes when that tile's houses are done.
- `w1409229451`'s hedge ends 2 m before the neighbour's drive: the plots are cut a little differently here.

## Guessed

- `w1409228007`'s door: it is under the porch, out of sight; its place and colour are a guess.
- The walk from the drive to `w1409229451`'s steps: the way there is behind the planting.
- On Radhusvägen: a paved walk from the drive to the doors of `w1409339857` and `w1409242432`, and a gap in `w1409347785`'s fence with slabs to its door.
- How far each stretch of a garden's edge runs, and the sizes of trees and shrubs.

## Not seen from the street: a photo would tell

- The backs of all of them, and the south walls of `w1409229447`, `…448` and `…452`.
