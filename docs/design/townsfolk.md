# Townsfolk in Elmhood

Lane `core:townsfolk`. Status: done.

People who live in Älmhult walk about the town: to work, to lunch, to the shops, to school and
home again. Every player sees the same person at the same place. No celebrations of any kind:
ordinary days only.

## Who decides where people are: a seeded population and the server clock

**Nothing is sent. Every client derives the same residents, the same plan for each of them for the
day, and the same walk along the same streets, and evaluates it at the server's time.** Like the
commuters, the trains and the deer.

| | Server simulates (like the cars) | **Seed + clock (like the commuters)** |
|---|---|---|
| Same for everyone | yes | yes: the same network, the same integer route search, the same clock |
| Bandwidth, server CPU | a message per person per change | none |
| A late joiner | needs state | computes it |
| Cars stop for them | possible | no: people wait for cars instead |
| React to a player | the server decides | each client for its own player, as with the animals |

Cars are simulated on the server because a car blocked by a player blocks the car behind it, and
that must agree. A person held up at a kerb blocks nobody, so a small difference between two
clients does no harm, and it heals: see "Local deviations".

## The walking network

`tools/scripts/walknet.ts` builds the network from `town/roads.gen.json` and every
`tile.gen.json`. Vite builds it into a lazy chunk (as it does the town map's picture), so
nothing is committed and it can't go stale.

- **Lines.** A street with pavements (`streetEdges`, the rule that draws them) gives one line along
  each pavement. A footway, path or pedestrian street gives its centre line. A street without
  pavements gives a line along each edge, which costs more. Trunk and primary roads without
  pavements, tunnels and bridges for feet only give none.
- **Corners and crossings.** Round each junction, neighbouring lines join at the corner, so going
  round a block needs no crossing. A crossing joins the two sides of one arm. It is cheap at a
  zebra crossing, dear elsewhere and dearer the bigger the road, so a route goes by the zebra
  when there is one nearby.
- **Clear.** A line that comes within 0.75 m of a building, or enters water, or crosses a fence, is dropped.
  Then only the largest connected part is kept.
- **Doors.** A home joins the network by the door one sees (`tools/scripts/doorWays.ts`): from right before it, over its landing and down
  its steps, along its garden's own path or drive (beside a car that stands there) and out at its gate to the nearest line. The houses and
  gardens are laid out for it as the game does it, so it goes through no hedge, fence, thing or neighbour's garden; a row of homes and a
  block of flats have one for each of their doors. A home made by hand, or whose door has no such way (one in ten), and every other
  destination without a door of its own join by a straight stretch from the wall nearest a line, if that is clear. One with neither is not
  used. `outOf` in `packages/walk` gives a door's whole way to the street; a cyclist gets on at the foot of the steps.

Costs are whole centimetres and the search only compares integers, so every browser finds the same
route.

## The cycling network

`tools/scripts/ridenet.ts` builds a second, smaller network the same way: the middle line of every street and
cycle path one may cycle on, with how far to the right of it one keeps. One-way streets and
roundabouts lead one way. The last metres before a bigger street (or where a path meets one) are
marked: there a cyclist brakes for a car that is coming. About a quarter of those who work, and some
school children, cycle where it is further than 450 m, up to 3 km. A cyclist rides from the door to the nearest
street, along it, and to the other door. Cars don't know about them, so they keep in for a car from behind.

## Who they are and what they do

A fixed population (6 000, about as many as really live in the town) lives in the town's homes: more in blocks of flats than in
houses. A person has an id, a home, a role, a pace and a look, all from the seed, so the same
person leaves the same door every day. The Swedish date and the role give each person's plan for
the day, as a list of walks:

| Role | Weekdays |
|---|---|
| Worker | to work 06:30–09:00, half of them out to lunch 11:30–13:00, home 15:30–18:00, some by the shops |
| At home | one to three errands 09:30–18:30: shops, a café, the library, a bench |
| School child | to the nearest school in time for eight, home 13:30–15:30; some out to a friend's |
| With a small child | the child by the hand to preschool before work and home again after, or out with the pram |
| Dog owner, jogger | a round from home and back, mornings and evenings |

Shops and cafés draw people only while they are open (their own hours, `town/places.gen.json`).

At weekends nobody goes to work or school and errands are later and fewer. After 19:00 few are out,
and at night almost none. A person only walks to places within about 1.2 km: the others drive.

## Which people are drawn

Once a day's plans exist (sorted by start), the walks going on now are a slice
of the list. One whose start, end and possible detour lie nowhere near the player is skipped
without a search. The rest get a route, those
probably nearest first, with a little of the search done every frame. The time is the town's
(`sky/environment.ts`), so `?time=12.5` shows the lunch hour; as that clock stands still, people live
through the 20 minutes from it, over and over.

| | Phone | Desktop |
|---|---|---|
| Kuller figures (one draw call each) | the nearest 16, to 60 m | the nearest 32, to 90 m |
| Beyond that: simple instanced figures (one draw call for all) | to 160 m | to 260 m |
| New figures | one a frame | one a frame |
| Work per frame | 0.5 ms | 0.5 ms |

Figures are pooled and reused. Nothing is allocated per frame. Within 30 m people are solid, the size
of a player (`physics/feeds.ts`).

## Local deviations

On top of the shared walk each client adds three small things. All of them fade, so everyone comes
back to the same place:

- **Waiting for cars.** Before a crossing, a person waits while a car is about to pass it. Cars are the
  same for everyone, so clients mostly agree. Afterwards the person walks a third faster until the lost time is made up.
- **Stepping aside** for a player or for someone coming the other way: up to 0.6 m.
- **Glances and waves.** Within 5 m somebody turns a little towards the player. A player who waves within 12 m is
  waved back to, by everyone who can see it; they stop for it and catch up afterwards.

- **A word with somebody.** Three in ten of those who come towards each other on foot stop, turn to each other and talk for 9–21 s. Who
  they are goes by their two numbers and the day (`meeting` in `pauses.ts`), so it comes about on every page that sees them pass; the standing is each page's own. They make up the time after.

## Stops on the way

Stops are part of the shared walk (`Walker.pause`), so everyone sees them alike:

- **The billboard.** Two in five of those who pass in front of the screen on Stortorget stop for 5–14 s and look.
- **Benches.** A quarter of the outings of those at home go to a bench within 400 m of home (one of the
  map's benches that faces a way, reached from where one stands up in front of it): they sit 6–21 minutes
  and walk home. Each sits on a place of the bench's three nobody else in town sits on then (`seatBenches`,
  over the day's plans, so every client gives the same places); whoever finds a bench full stays home.
  Only when nothing falls and the wind is light: all who would at 12 °C or more, a fifth at freezing,
  nobody below −3 °C (`sitsOut`, from the forecast as the walk starts). A near figure steps from the
  front of the bench onto its place and sits (`townsfolk/bench.ts`); a player who sits on that place
  has it, and the townsperson stands in front of the bench instead. Far ones stand at the bench.
- **Dogs.** Whoever is out with a dog stops every 22–60 m for 3–9 s while it sniffs (`sniffs.ts`), never in a street. Standing, the dog has its nose down
  and looks up in turns, and sits after 9 s (`wildlife/dogs.ts`).
- **What they carry** (`carry.ts`, tested) follows from where they have been: three in four leave a shop with a bag and have it until they are home,
  about half leave a café with a cup before half past four and drink from it now and then, nine children in ten have a school bag to school and back.
  Nobody with a dog, a pram, a child or on a bicycle carries anything but that. Drawn within 40 m, one draw call for each of the three kinds.
- **Washing and the garden table** (`terrace.ts`, `laundry.ts`; with those who work in their gardens, `yardwork.ts`, `Gardeners.tsx`). April to October, on a
  dry day over 7 °C that isn't windy, about one in five of those with a clothes line wash in a stretch of four turns (2 h 40 min): hung up piece by piece in
  the first, taken in in the last, swaying in the wind between. In a shower it isn't there. From 15 °C somebody sits at the garden's table with a cup, at
  every other one with somebody opposite. Only where there is a clear way to it round the house (worked out in the tile worker). `?gardeners=wash` and
  `?gardeners=sit` show them; the washing goes by the turn, so look at more than one hour. Nobody works in their garden when it is soon dark (`UNTIL`).
- **Their front doors open** (`homeDoors.ts`, tested; where each is, how large and what it is made of: town-kit's `home-doors.ts`, sent with the tile by its
  worker). Within 32 m of the player the leaf swings out as somebody comes or goes, a stairwell's two leaves of glass, and they walk out of the hall
  behind it: dim by day, lit in the evening. A leaf is the shut door's own pieces in the buildings' own material, so its glass, panels and handle don't
  change as it opens. Farther off, and by a door made by hand or in a recess, they grow out of the door as before. A shut door is the building's own;
  an open one is a draw a leaf, and one for all the halls. `refresh` has a walk's way ready 2 s ahead for it.
  One at a time goes through a door (`Turns`, each page's own): the others wait inside, or a step outside. Nobody stops for a word there.
  Those who work in their gardens come and go through it too (`doorways`), over the landing and down the steps (`Yard.out`, worked out in the tile
  worker); a mower stands by the steps.
  Down a door's steps one stands on each tread (`treads` in `packages/walk`).
- **Shop windows and phones** (`pauses.ts`, tested). About one in eight of those who pass a shop's door on foot stops beside it for 5–13 s and looks in; one
  in six stops once on a walk for 7–17 s with the phone in hand. Never in a street, nor with a dog, a pram, a child, a cup (the phone) or a bus to catch.
- **The post.** On weekday mornings a few carriers walk rounds of some twenty mailboxes, nine in ten of the town's in all: out of a door near the
  first box, a step aside to each, 6.5 s before it with a letter, in at a door near the last. Every carrier has nine rounds, one each half hour from nine.
  The way through all the boxes is made with the client's build (`roundsOf`: the nearest next, then turned round where that is shorter; what lies behind a
  box, through the gardens, counts as far). The stops are `Walker.sniffs`, as a dog's. Carriers and hours are made up; no mark or firm is on them.
- **Events.** When the town's calendar lists something that is on at a place the game knows (a named place, or Stortorget),
  7–12 people walk there from their homes shortly before it starts, stand outside until it ends, and walk home. Only from the real calendar,
  only with hours, and never a celebration.

## The bus

People come to the bus stops, wait, get on, and get off (`townsfolk/riders.ts`, pure, tested; `busFolk.ts` runs it near the player).

- **Who.** Those who get on or off are the bus's own passengers (`buses/passengers.ts`): who sits on each seat between two stops follows from the run,
  so the ones whose seat changes at a stop are the ones who step off there, and the ones who wait are those who sit down after. Fuller in the rush hours, a third as full at
  weekends, least late. At most 5 at a stop, 12 at the ends of a trip, two where the bus stands only a few seconds. Those who wait come from a door within 420 m and are there 1–6 minutes
  before the timetable's time. All of it is a guess: no open data says who rides.
- **Where they wait.** In two rows along the kerb from the bus's front door backwards, off what stands there (the physics is
  asked once: `roomToStand`, `openWay`), in the shelter where there is one. As the bus comes they turn to it.
- **The real bus.** They go by the bus as it is drawn, late or early. With its doors open they step in one after the other by the front door;
  those who get off come out of the rear one and walk to a door near by. If it is cancelled, or goes without somebody, they walk home.
- **The same for all:** who comes, when, and to which spot. Each page's own: the steps from the spot to the door, and that a page that comes when the bus has gone doesn't see those who got off.
- **The passengers one sees** in the bus (`vehicles/sitters.ts`) change at the stops too: they are gone as the doors open, and the new ones sit down one after the other. They are those who step on and off, in the same clothes; where more change than there is time for at the door, the rest just come or go.
- **Nobody** waits where the walking network has no way on the bus's side of the road (most stops in the country, a few in town).

## Weather and season

The forecast at the time a walk starts decides whether it happens, so clients agree: the harder it rains or snows, the fewer
leave home, and whoever stays in does so all day. Work, school and the dog hold people back less, snow on the ground keeps
cyclists home. They walk up to a fifth quicker in it. Clothes follow the air temperature (cold below 5 °C, warm above 17 °C). Umbrellas
go up when it rains.

## Stages

1. (done) The network, residents, workers and errands, waiting for cars, drawing.
2. (done) Dog walkers, joggers, prams, school children, cyclists.
3. (done) Places: opening hours and doors from `core:places`; in and out of open shops.
4. (done) Reactions: glances, waving back, the billboard, a few people by the venue of a listed event.
5. (done) Weather and season: fewer people and umbrellas in rain, warm clothes in winter, hurrying in snow.
