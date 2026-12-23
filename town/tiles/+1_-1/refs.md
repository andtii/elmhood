# Tile +1_-1: Södra Krongatan, Södra Parkgatan, Dalgatan, Östergatan

How the houses look is in `looks.ts`, one line a house.

## Sources

- Google Street View, May 2026 (Dalgatan and Östergatan: June 2011, so colours may have changed since),
  looked at in the browser on 2026-12-22, from the streets. Nothing was downloaded, traced or committed (AGENTS.md, section 5). Colours, pitches and plinths are by eye.
- Outlines: OpenStreetMap. Walls' heights, roofs' heights and ridges: Lantmäteriet's laser, where it could measure.

## Seen

| Building | What it is |
|---|---|
| `w1408861639`, `…640`, `…638` | Three alike: white render, a steep grey-green tiled roof, the gable to Södra Krongatan with a white door under a balcony |
| `w552873181` | Grey render with white corners, a broken roof with a hipped top |
| `w552873182` | White lying boards, two storeys, modern; two curved roof halves, the black door in the recess between them |
| `w552873178` | Yellow boards, two storeys, black tiles, a wide dormer |
| `w552873177` | White boards, a steep dark roof |
| `w552873176` | Reddish brown brick, black boards in the gables, split-level |
| `w552873191` | Pale render, orange tiles, a wide dark dormer |
| `w552873190` | Two storeys of brick painted greyish white |
| `w552873189` | Ochre render, two storeys, red tiles, the entrance to the east |
| `w552873186`, `…187` | Yellow boards and red broken roofs; `…187` is the garage, with two white doors |
| `w552873183`, `…184`, `…185` | Södra Parkgatan's villas: broken roofs, a gable over the front, crossed windows; pale render, red brick, yellow brick |
| `w1106018891`, `…892` | Dalgatan: long low houses under flat roofs, one of red brick, one white to the south and red to the street |
| `w1106018894` | Red-orange brick, a low gable to Dalgatan, a double garage beside the door |
| `w1106018897` | Red brick, light blue boards in the gable |
| `w1408923443` | Red brick on a raised cellar |
| `w1408923439`, `…447` | Östergatan: a low gable with dark boards to the street over a raised cellar; yellow brick, and white with red corners |
| `w553840429` | Yellow brick, four storeys, the entrance on Östra Esplanaden |
| `w553840430`, `…431` | Two blocks alike: four storeys over a cellar, pale render, a low dark roof |
| `w553840432` | The long yellow brick block by Östergatan |

## Gardens towards the street

From the same pictures as the houses. Heights are by eye; how far each stretch runs, and on which side a drive
lies where "?" stands, are guesses. What stands behind the houses is made up.

| Building | Edge | Drive | Before the house |
|---|---|---|---|
| `w552873181` | hedge 2 m with an arch over the gate | south side, gravel | hidden |
| `w552873182` | hedge 1.3 m | north side, slabs | |
| `w1408861638`, `…639`, `…640` | open lawn | slabs (?) | low planters |
| `w552873178` | wire mesh 0.9 m on a low kerb, stone posts, an iron gate (as high as the fence; its place, and the door in the north wall by its steps: guesses); to Södra Parkgatan an arch 2 m wide cut in the tall hedge, no gate seen in it (May 2026, not drawn) | none seen | tall evergreens to the north |
| `w552873177` | hedge 2 m with a cut arch | south side, gravel | hidden |
| `w552873176` | black two-rail fence 0.8 m | gravel (?) | lawn |
| `w552873191` | black mesh 0.9 m on a fieldstone edge | east side, to the carport | lawn |
| `w552873190` | iron fence 0.8 m on low concrete | west side, gravel, to the shed behind | lawn |
| `w552873186` | hedge 2 m; the way in is the drive, then a black metal gate 1.2 m wide between the garage and the hedge (not drawn) | Södra Krongatan, south of the hedge: gravel, 7 m wide, to the garage | hidden |
| `w552873183` | black iron fence 0.9 m | east side, to the carport behind | shrubs, lawn |
| `w552873184` | hedge 1.1 m on low fieldstone, stone posts, before the drive a pale iron gate of upright bars, 1.4 m, open inward (May 2026; one leaf seen, two drawn; its curved top is straight here) | east side | |
| `w552873185` | black iron fence 1 m, stone posts | west side, gravel | round clipped bushes |
| `w1106018892` | white rendered wall 0.6 m, black coping | north side, to the garage | clipped shrubs, lawn |
| `w1106018891` | brown board fence 1.2 m on concrete, then a brick wall 1.5 m; between them the fence steps back round a paved bay 5 to 7 m wide, taken for the way in (no gate seen) | asphalt beside the fence, perhaps the neighbour's | a large tree |
| `w1106018894` | red brick wall 0.7 m, green coping | north side, two cars wide, slabs | lawn, a black shed |
| `w1106018897` | hedge 1.5 m (behind a low picket fence, not drawn), unbroken as far as the pictures reach | none | the way in, at the north end: a guess |
| `w1408923443` | reddish stone wall 0.5 m | north side, asphalt, to the double garage | tall shrubs |
| `w1408923439` | brown two-rail fence 0.7 m on concrete | north side, asphalt | lawn, a path to the south side |
| `w1408923447` | stone wall 0.4 m, a small bed; the way in by the drive, no gate | Östergatan, north of the house: grey gravel, 3 m, no garage | dense shrubs 1 to 2 m |

## Different from life

- The three on Södra Parkgatan and `w552873181` are drawn with straight gables where the real ones are rounded or
  hipped at the top. Each has its own bays, porches and terraces: they deserve a `building.tsx`.
- `w552873182`'s curved roof halves are one low gable.
- The flats' balconies: in life recessed with red fronts, in the game where the generator puts them.
- `w553840432` steps down to two storeys in its south part; here it is one height.
- The low bases under the fences of `w552873178`, `w552873190` and `w552873191` are left out: how high they are wasn't noted. The stone posts'
  grey is a guess.
- `w1408923439`'s garage in the cellar, in the gable to the street, and that gable's window were looked at on 2026-12-23 (June 2011), and the south wall as far as 5 m from
  the street; the rest of that wall, with the way in, is a guess, and so is the awning's colour (striped in life). How deep the drive goes: two looks said 1.4 and 1.9 m under the lawn (here 1.4).
  How high the grey cellar wall shows (0.9) is by eye. The gable is some 7.5 m wide in life and by the laser, its left 2 m standing far back; the map has one front of 9.4 m. Left out: a second brown cellar door left of the garage, down steps.
- `w1106018892` is red-orange brick with its south wall white; what its north and west walls are wasn't seen (red here).
- `w552873187` stands before its house: the drive goes past its doors on their north side, not up to them.
- Trims and doors take the nearest of the shared palettes.

## Guessed

- `w1106018890` as a garage (its place says so, it is hardly seen), and the roof of `w1408923443`.

## Not seen from the street: a photo would tell

- The backs of all of them.
- The front doors of `w552873177`, `…178`, `…181`, `…185` and `…191`; the entrances of the three blocks of flats.
- The ground floors of `w552873177` and `…181`, and the lower part of `…186` (tall hedges).
- `w1408923445` and `w1408923448`: hardly anything, so they have no line and look as the generator makes them.
- The front doors of all the houses on Dalgatan and Östergatan but `w1106018894`.
