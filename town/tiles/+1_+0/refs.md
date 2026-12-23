# Tile +1_+0: street furniture, park, gardens

Each detailed building has its own `refs.md`; this is about `tile.tsx`.

## Norra Esplanaden's east pavement (`esplanaden.ts`)

These things stand along no. 6 and the corner house, mostly in **tile +0_+0's square** (x < 250),
on the east side of the street only. +0_+0's own `tile.tsx` puts nothing there; its generated
lamps, bins and bike stands are kept clear of.

- Mapillary, alexander2010, 7 August 2023:
  [1](https://www.mapillary.com/app/?pKey=682260590605246),
  [2](https://www.mapillary.com/app/?pKey=339910431796267),
  [3](https://www.mapillary.com/app/?pKey=806416641122446),
  [4](https://www.mapillary.com/app/?pKey=2020378198296118),
  [5](https://www.mapillary.com/app/?pKey=119581817882716),
  [6](https://www.mapillary.com/app/?pKey=6376933339086085),
  [7](https://www.mapillary.com/app/?pKey=843052757188032),
  [8](https://www.mapillary.com/app/?pKey=266462802867788),
  [9](https://www.mapillary.com/app/?pKey=629426219296935),
  [10](https://www.mapillary.com/app/?pKey=835535191479710),
  [11](https://www.mapillary.com/app/?pKey=829904101845344),
  [12](https://www.mapillary.com/app/?pKey=339840941714325)
- From the photos: street trees in square pits with a metal edge; the round black bowls of yellow
  and purple flowers; armchairs with a small table behind them; the dark sorting bin with a green
  label; grey litter bins; steel bike hoops; steel bollards and low beds at the zebra crossing;
  tall grey lamp posts with "Upplev Älmhult" banners; café tables on the lawn at no. 6's south end.
- Guessed: how many of each, and exactly where; the bikes; the colours of the dots on the banners.
- The neighbour's ground isn't known here (`heightAt` stops at x = 250): `groundWest` follows its
  slope, and the paving lies 0.18 m over it. If the terrain is made again, check it.

## The rest

- The park by Norra Parkgatan: the paths, trees, hedge and three benches are the map's. The other
  benches, the bins, beds and picnic tables are guesses.
- Gardens (`gardens.ts`, the eight villas and the Krongatan houses) and the flats' courtyards: there
  are no photos from behind the houses, so all of it is made up.
- Garden furniture is out May to September, flowers and trampolines April to October.
- The pingis table (`games.json`, section 56) on the open lawn by Södra Parkgatan, east of the park's
  wood: a guess, there is none in life. It stands clear of the paths, trees and benches with room to
  run round it (rundpingis); its sign beside it, on the north side.
- **w1425025742** (`looks.ts`), the waste store by Norra Parkgatan, seen in Google Street View (imagery of May 2026, by eye, no picture kept): one storey of
  rust-coloured steel panels, most of them perforated, a grey steel door near the right end, a thin flat roof on posts. By eye it is
  about 14.6 × 5.5 m under its roof's overhang; the map's outline is 20.8 × 8.8 m and is kept, so the dark panels are drawn longer.
  Its front faces north and was seen in shade: the colours are taken a step lighter than they looked. Not drawn: the open gap between the walls and the roof, and the holes in the panels. Its back was not seen.
