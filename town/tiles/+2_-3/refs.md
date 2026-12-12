# Tile +2_-3: by the football pitch off Radhusvägen

Hand-placed things in `tile.tsx` (geometry in `park.ts`, board faces in `boards.ts`, the 9-hole course in `discgolf9.ts` and `course.ts`; tiles +2_-4 and +1_-4 build their part of the course with `courseTile.tsx`).

## Sources

- **OSM**, read 2026-12-09:
  - `w802866050`, the football pitch (`leisure=pitch`, `sport=soccer`);
  - `w802866051`, the fire pit (`leisure=firepit`), mapped as a small area south of the pitch;
  - `w1558506102`, Hundleksparken (`leisure=dog_park`, `barrier=fence`).
- **The club's board, Älmhult Discgolf** (rules, welcome and sponsors), east of the path. It is not the 9-hole course's map board below; the owner confirmed its place on 2026-12-09.
  - Position: the owner's own pin (56.544995, 14.145970), in the wood about 5 m east of the north–south path. Moved there on 2026-12-09; the first pin (56.545511, 14.145919, at the pitch's north-west corner) was wrong.
  - Look: a photo the owner shared in chat of the board at the tee. It was looked at only, not committed. It shows a person in front and text added on top; neither is modelled.

- **The 9-hole Älmhult Discgolfpark** (DiscGolfPark, 2021; "Älmhult Junior DiscGolfPark" on its hole signs). There are two courses here: this one, and the older 18-hole course (2007) whose start is about 230 m north. Read 2026-12-09, looked at only, nothing committed:
  - the course map, the board at the start: https://www.discgolfpark.com/?p=11389 (`Almhult-9-DGP.png`);
  - the nine hole signs (par 3 each; 45, 48, 62, 73, 40, 76, 72, 57 and 81 m) and the club's photos of tees and baskets: https://www.almhultdiscgolf.se/banan;
  - UDisc: https://udisc.com/courses/aelmhult-discgolfparks-9-halsbana-SQ9d (the course's pin, 56.544841, 14.145724, and "Parkering finns vid hål 5"). Its hole map needs a login and was not used.
  - How the holes in `discgolf9.ts` were placed: the course map's paths were fitted to the OSM paths of this and the neighbouring tiles (a similarity transform, 0.21 m per map pixel and 0.35° of turn; half the map's path pixels lie within 2.9 m of an OSM path). The map's information board then lands 3.8 m from UDisc's pin for the course, and every tee is on the same side of its path as on the map. The map is not to scale (hole 9 is 104 m on it), so each fairway is scaled about its tee to the length on its sign. Expect a few metres' error, more at the far baskets.

## Modelled

- **Discgolf board** (the club's board), facing the path to the west:
  - two dark timber posts under a small dark plank roof;
  - a sage-green course board:
    - "Älmhult Discgolfpark" top left, the club badge faint top right;
    - six panels of welcome and rules text in Swedish and English, drawn as headings and lines of small print;
    - a "Sponsorer" column of plates on the right;
  - the white "discsport – The Discgolfers Supplier" banner below it, on two stakes;
  - a black bin to the left.
- **The 9-hole course's map board**, at the map's information board beside tee 1, west of the path, read facing east (east is up on the map): one print on a dark steel plate between two posts. The face is our own drawing from `discgolf9.ts` and the generated tiles, in the layout of the club's board: the title, the club badge, the welcome, rules and map key panel (headings and lines of small print), the score card, the holes with tees, baskets and numbers, paths, the parking by hole 5, the houses to the west and a compass rose.
- **The 9-hole course's tees, hole signs and baskets** (`course.ts`), each tile building the ones that stand in it (here tee 1 and the baskets of holes 1 and 9):
  - tee: an artificial turf mat (3 × 1.5 m) in a white board frame on an oval gravel bed, along the line of play, following the ground (a few degrees at most); it is stood on: its collider is the mat with a gentle apron round it (`padCollider` in course.ts), so nobody sinks into it or is turned aside at its edge;
  - hole sign: on a galvanised post at the back right of the tee, turned to face the way you come; its face (`boards.ts`) like the club's signs: the number, "Älmhult Junior DiscGolfPark", par, length, an orange note, the badge, and the hole drawn from `discgolf9.ts` with the basket at the top;
  - basket: a DiscGolfPark Pro Target on worn ground, drawn by the game with chains that swing (`discBaskets` in `@elmhood/town-kit`, AGENTS.md section 36); the band's text faces down the fairway. You bump into its pole, tray and band. Measures: PDGA certification 19-84 (https://www.pdga.com/technical-standards/equipment-certification/targets/discgolfpark-target: rim 84 cm up, tray 19 cm deep and 67 cm inside, 14 outer and 14 inner chains) and the maker's page (https://www.discgolfpark.com/discgolfpark/products/discgolfpark-pro-target/: 5 mm galvanised chain, 54 mm pole, yellow rack in Europe). The band's print, the rack's yellow wires and the pole's cap are from a photo of Älmhult's own baskets the owner showed (looked at only, not kept here). The band's height and where the chains are hooked on are read off photos;
- **The game** (`games.json`, AGENTS.md section 36): the 9-hole course is a disc golf board at the course map board (537.4, 687.1), with its holes copied from `discgolf9.ts` (tee: the fairway's first point; basket: its last; `via`: the bends between) and the pars and lengths of the hole signs. Change both together: `games.json` is plain data the game server reads too.
- **After dark** (`night.ts`, asked for by the owner for night play; no photo of the park at night):
  - park lamps (a slim pole with a small lantern over the path) every 30 m or so along the park's paths round the course (OSM ways 299120688, 553030145, 395180058, 395180051, 395180042, 802866052), on the right going along each, none within 4 m of a fairway or the course map board; they light the ground like the town's street lamps and come on at dusk;
  - at night a quiet neon glow on the course: a tube along each tee's frame, the edges of the basket's yellow band and the tray's rim, and a frame round each hole sign, whose face (and the course map board's) is lit from behind; a little light falls on each tee and round each basket. It follows the town's night (nothing by day). This is a game's choice, not the real park.
- **Fire pit**, on the mapped outline: a gravel pad, a ring of stones with ash in the middle, a steel grill grate on legs over half of it, and three split-log benches round it.
- **Hundleksparken.** The fence comes from the pipeline. This tile adds a green name board outside the middle of the west side, and a bench and a dog-waste bin inside.
- Posts, board, bin, stones, benches and the bench and bin in the dog park are solid (one trimesh).

## Guessed

- **Discgolf board:** the size (about 3.2 m wide, roof top 2.8 m), the exact facing and the panel layout are from the photo's look. The panel text is not legible in the photo, so the panels are headings plus lines; the sponsor plates are plain coloured bars, not real logos.
- **9-hole map board:** its size (1.54 × 1.04 m, the print's proportions, bottom 0.81 m up), posts and facing are a typical DiscGolfPark board; there is no photo of it. The score card's total is the sum of the holes, 554 m: the club's board says 504 m, which doesn't add up.
- **Tees, signs and baskets:** sizes are typical DiscGolfPark ones; the look is from the club's photos and signs (turf mats with white edges, signs on one post, galvanised baskets with a yellow band). The signs' orange notes are lines, not the real text. Tees 1 and 2 are 1.3 and 1.6 m off the fitted spot, where generated forest trees stood on their pads.
- **Fairways:** `clearings.ts` keeps the pipeline's scattered forest trees off an 11 m lane along each fairway, 13 m round each tee, 12 m round each basket, a 8 m cut straight from tee to basket on the doglegs, and 6 m round the course map board (tiles +2_-4 and +1_-4 use the same list). The generated spruces' lowest branches reach 4 m and more from the trunk, so narrower lanes (6 m, as first guessed from the club's photos) were roofed over and hid 7 of the 9 baskets from their tees; now all but hole 7's (one big spruce) are in view, checked from each tee in the game. The wood itself is still the generic fill, so the trees along a lane are not the real ones.
- **Fire pit:** the layout, the grate and the benches are a typical Swedish grillplats, not from a photo.
- **Hundleksparken:** the name board's position and the bench and bin inside are guessed. There is no photo.

## Known gaps

- The 18-hole course is not mapped at all. OSM has none of either course.
- The pipeline's fence round Hundleksparken has no gate (OSM maps none), so you can't walk in. Its style is the generic fence, not a mesh dog-park fence. Both are noted on the claim for the pipeline.
