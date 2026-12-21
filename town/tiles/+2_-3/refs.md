# Tile +2_-3: by the football pitch off Radhusvägen

Hand-placed things in `tile.tsx` (geometry in `park.ts`, the club's board in `boards.ts`). The park's two disc golf courses are data only: their holes in `games.json`, their look in `discgolf.ts`. The client draws them in every tile they cross (`apps/client/src/discgolf/course/`, AGENTS.md section 36), both courses with the same code.

## Sources

- **OSM**, read 2026-12-09:
  - `w802866050`, the football pitch (`leisure=pitch`, `sport=soccer`);
  - `w802866051`, the fire pit (`leisure=firepit`), mapped as a small area south of the pitch;
  - `w1558506102`, Hundleksparken (`leisure=dog_park`, `barrier=fence`).
- **The club's board, Älmhult Discgolf** (rules, welcome and sponsors), east of the path. It is not the 9-hole course's map board below; the owner confirmed its place on 2026-12-09.
  - Position: the owner's own pin (56.544995, 14.145970), in the wood about 5 m east of the north–south path. Moved there on 2026-12-09; the first pin (56.545511, 14.145919, at the pitch's north-west corner) was wrong.
  - On 2026-12-21 the owner placed the welcome board closer to the mat, with the course map next to its right post facing the path. The exact gaps are estimates. The welcome board stands about 3 m from the centre of the mat, with about 15 cm between the nearest posts.
  - Look: a photo the owner shared in chat of the board at the tee. It was looked at only, not committed. It shows a person in front and text added on top; neither is modelled.

- **The 9-hole Älmhult Discgolfpark** (DiscGolfPark, 2021; "Älmhult Junior DiscGolfPark" on its hole signs). Read 2026-12-09, looked at only, nothing committed:
  - the course map, the board at the start: https://www.discgolfpark.com/?p=11389 (`Almhult-9-DGP.png`);
  - the nine hole signs (par 3 each; 45, 48, 62, 73, 40, 76, 72, 57 and 81 m) and the club's photos of tees and baskets: https://www.almhultdiscgolf.se/banan;
  - UDisc: https://udisc.com/courses/aelmhult-discgolfparks-9-halsbana-SQ9d (the course's pin, 56.544841, 14.145724, and "Parkering finns vid hål 5"). Its hole map needs a login and was not used.
  - How its holes were placed: the course map's paths were fitted to the OSM paths of this and the neighbouring tiles (a similarity transform, 0.21 m per map pixel and 0.35° of turn; half the map's path pixels lie within 2.9 m of an OSM path). The map's information board then lands 3.8 m from UDisc's pin for the course, and every tee is on the same side of its path as on the map. The map is not to scale (hole 9 is 104 m on it), so each fairway is scaled about its tee to the length on its sign. Expect a few metres' error, more at the far baskets.

- **The 18-hole Älmhult Discgolfpark** (founded 2007, the club's older and main course). Read 2026-12-20, looked at only, nothing committed:
  - the club's page, https://www.almhultdiscgolf.se/banan: the 18 hole signs (number, par, length, the hole drawn, its note), the course map (the board at the start), and the lengths of the main (silver) tees since 2025: 110, 78, 73, 121, 160, 90, 64, 100, 85, 81, 67, 101, 128, 97, 85, 80, 127 and 91 m, 1738 m together;
  - Metrix: https://discgolfmetrix.com/course/13499 (par 57: 5, 13 and 17 are par 4, the rest par 3);
  - UDisc: https://udisc.com/courses/aelmhults-discgolfbana-eNDA. Its hole map needs a login and was not used. Its pin for the course (56.547056, 14.146801) lies some 230 m north of the start used here, out on the course;
  - OpenStreetMap (© OpenStreetMap contributors, ODbL) for the paths. It has no tee or basket of either course;
  - Markhöjdmodell and Laserdata skog (scanned 2025-03-22), © Lantmäteriet, processed, CC BY 4.0: the stone walls, banks and ditches, and where the wood is open under the crowns. Only the tees' and baskets' places, chosen with their help, are here.

## The 18 holes: what is measured and what is guessed

**Measured (from the signs, the map and Metrix):** each hole's length and par, the order, which holes cross and which way each one bends, and that hole 1 starts and hole 18 ends by the club's board.

**Guessed: the exact spot of every tee and basket.** The course map is a drawing without a scale. It was fitted to the paths (0.32 m per map pixel, turned 7.4°; half of what could be compared lies within 10 m), then eased onto the stone walls, the path junctions and the club's board; each hole was then given its sign's length and moved at most 8 m and 5° to the nearest open lane in the laser data. Expect 5 to 10 m of error, more at 13, 15 and 16. **No photo has been compared yet.**

| Hole | Par | Length | Tee (x, z) | Basket (x, z) | How sure |
|---|---|---|---|---|---|
| 1 | 3 | 110 m | 551.0, 662.5 | 659.3, 649.9 | set by hand against the walls, banks and paths there; starts by the club's board |
| 2 | 3 | 78 m | 627.0, 682.5 | 691.0, 723.9 | set by hand against the walls, banks and paths there |
| 3 | 3 | 73 m | 730.5, 681.9 | 707.3, 749.8 | fitted, 5 to 10 m |
| 4 | 3 | 121 m | 658.5, 754.6 | 770.1, 783.4 | fitted, 5 to 10 m |
| 5 | 4 | 160 m | 776.2, 827.9 | 620.9, 796.2 | set by hand against the walls, banks and paths there |
| 6 | 3 | 90 m | 672.1, 780.1 | 589.2, 745.2 | fitted, 5 to 10 m |
| 7 | 3 | 64 m | 574.4, 729.6 | 638.2, 724.5 | fitted, 5 to 10 m |
| 8 | 3 | 100 m | 651.1, 741.4 | 714.5, 664.8 | fitted, 5 to 10 m |
| 9 | 3 | 85 m | 732.9, 583.0 | 748.6, 503.8 | fitted, 5 to 10 m |
| 10 | 3 | 81 m | 718.9, 495.0 | 798.4, 489.4 | fitted, 5 to 10 m |
| 11 | 3 | 67 m | 826.7, 498.9 | 813.7, 436.4 | fitted, 5 to 10 m |
| 12 | 3 | 101 m | 838.8, 455.1 | 851.4, 355.3 | fitted, 5 to 10 m |
| 13 | 4 | 128 m | 761.9, 353.4 | 859.0, 278.9 | least sure: little on the map to fit it to |
| 14 | 3 | 97 m | 858.1, 314.5 | 780.6, 358.5 | the tee moved 8.5 m off a bank to level ground |
| 15 | 3 | 85 m | 750.6, 368.5 | 733.1, 451.6 | least sure |
| 16 | 3 | 80 m | 729.3, 529.6 | 680.3, 592.1 | least sure |
| 17 | 4 | 127 m | 707.9, 587.6 | 653.2, 691.2 | set by hand against the walls, banks and paths there |
| 18 | 3 | 91 m | 640.2, 712.1 | 550.0, 706.5 | set by hand against the walls, banks and paths there; ends by the club's board |

What a photo round (AGENTS.md section 34, "Discgolf, 18 hål") should settle first: where each tee mat and basket is, which side of the tee its sign stands on, and how wide the lane is.

## Modelled

- **Discgolf board** (the club's board), parallel to the 18-hole course’s first tee, facing the mat on its right side (owner’s correction, 2026-12-21):
  - two dark timber posts under a small dark plank roof;
  - a sage-green course board:
    - "Älmhult Discgolfpark" top left, the club badge faint top right;
    - six panels of welcome and rules text in Swedish and English, drawn as headings and lines of small print;
    - a "Sponsorer" column of plates on the right;
  - the white "discsport – The Discgolfers Supplier" banner below it, on two stakes;
  - a black bin to the left.
- **The courses' map boards**, one print each on a dark steel plate between two posts, read facing east (east is up, as on the club's): the 9-hole course's at the map's information board beside tee 1, west of the path; the 18-hole course's facing the path beside the club board's right post. The faces are our own drawing from `games.json` and the generated tiles, in the layout of the club's board: the title, the club badge, the welcome, rules and map key panel (headings and lines of small print), the score card, the holes with tees, baskets and numbers, paths, parking, houses and a compass rose.
- **Both courses' tees, hole signs and baskets**, drawn in whichever tile they stand in:
  - tee: an artificial turf mat (3 × 1.5 m) in a white board frame on an oval gravel bed, along the line of play, following the ground (a few degrees at most); it is stood on: its collider is the mat with a gentle apron round it, so nobody sinks into it or is turned aside at its edge;
  - hole sign: on a galvanised post at the back right of the tee, turned to face the way you come; its face like the club's signs: the number, "Älmhult Junior DiscGolfPark" (9 holes) or "Älmhult DiscGolfPark" (18), par, length, an orange note (what six of the 18 signs ask for, in short; else lines), the badge, and the hole drawn from `games.json` with the basket at the top;
  - basket: a DiscGolfPark Pro Target on worn ground, drawn by the game with chains that swing (`discBaskets` in `@elmhood/town-kit`, AGENTS.md section 36); the band's text faces down the fairway. You bump into its pole, tray and band. Measures: PDGA certification 19-84 (https://www.pdga.com/technical-standards/equipment-certification/targets/discgolfpark-target: rim 84 cm up, tray 19 cm deep and 67 cm inside, 14 outer and 14 inner chains) and the maker's page (https://www.discgolfpark.com/discgolfpark/products/discgolfpark-pro-target/: 5 mm galvanised chain, 54 mm pole, yellow rack in Europe). The band's print, the rack's yellow wires and the pole's cap are from a photo of Älmhult's own baskets the owner showed (looked at only, not kept here). The band's height and where the chains are hooked on are read off photos;
- **The game** (`games.json`, AGENTS.md section 36): each course is a disc golf board at its map board (537.4, 687.1 and 549.55, 666.5). Its holes (tee, basket, `via` the bends between) and the signs' pars and lengths are written there only: the server plays by them and the client draws from them.
- **After dark** (asked for by the owner for night play; no photo of the park at night):
  - park lamps (a slim pole with a small lantern over the path) every 30 m or so along the park's paths round the courses (`lit` in `discgolf.ts`: OSM ways 299120688, 553030145, 395180058, 395180051, 395180042, 802866052), on the right going along each, none within 4 m of a fairway or the course map board; they light the ground like the town's street lamps and come on at dusk;
  - at night a quiet neon glow on both courses: a tube along each tee's frame, the edges of the basket's yellow band and the tray's rim, and a frame round each hole sign, whose face (and the course map board's) is lit from behind; a little light falls on each tee and round each basket. It follows the town's night (nothing by day). This is a game's choice, not the real park.
- **Fire pit**, on the mapped outline: a gravel pad, a ring of stones with ash in the middle, a steel grill grate on legs over half of it, and three split-log benches round it.
- **Hundleksparken.** The fence comes from the pipeline. This tile adds a green name board outside the middle of the west side, and a bench and a dog-waste bin inside.
- Posts, board, bin, stones, benches and the bench and bin in the dog park are solid (one trimesh).

## Guessed

- **Discgolf board:** the size (about 3.2 m wide, roof top 2.8 m), and the panel layout are from the photo's look. The panel text is not legible in the photo, so the panels are headings plus lines; the sponsor plates are plain coloured bars, not real logos.
- **Map boards:** their size (1.54 m wide; the 9-hole one 1.04 m high, the print's proportions, bottom 0.81 m up), posts and facing are a typical DiscGolfPark board; there is no photo of them. The 9-hole score card's total is the sum of the holes, 554 m: the club's board says 504 m, which doesn't add up.
- **Tees, signs and baskets:** sizes are typical DiscGolfPark ones; the look is from the club's photos and signs (turf mats with white edges, signs on one post, galvanised baskets with a yellow band). The other signs' orange notes are lines, not the real text. The 9-hole course's tees 1 and 2 are 1.3 and 1.6 m off the fitted spot, where generated forest trees stood on their pads.
- **Fairways:** the client keeps the pipeline's scattered forest trees off an 11 m lane along each fairway, 13 m round each tee, 12 m round each basket, a 8 m cut straight from tee to basket on the doglegs, and 6 m round the course map board, on both courses and in every tile they cross. The generated spruces' lowest branches reach 4 m and more from the trunk, so narrower lanes (6 m, as first guessed from the club's photos) were roofed over and hid 7 of the 9-hole course's baskets from their tees; now all but hole 7's (one big spruce) are in view, checked from each tee in the game. The wood itself is still the generic fill, so the trees along a lane are not the real ones.
- **Fire pit:** the layout, the grate and the benches are a typical Swedish grillplats, not from a photo.
- **Hundleksparken:** the name board's position and the bench and bin inside are guessed. There is no photo.

## Known gaps

- OpenStreetMap has none of either course. The 18-hole course's other tees (the club has shorter and longer ones) are not there: only the main ones.
- The pipeline's fence round Hundleksparken has no gate (OSM maps none), so you can't walk in. Its style is the generic fence, not a mesh dog-park fence. Both are noted on the claim for the pipeline.
