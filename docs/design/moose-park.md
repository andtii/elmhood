# The moose park without a fence (lane core/moose-park; wish #811)

A glade in the forest north-east of Älmhult (tile `+3_+4`, on the paths there, 1.4 km from the station) where the moose are always at home and never run away. No fence, no gate, no ticket: one walks in among them.

## What happens

- **Six moose live there**: a cow with two calves, a cow with one, and a bull with antlers. They graze, wander about the glade, and rest, day and night, the same ones at the same places for everybody (from the shared clock, as all animals).
- **They are used to people.** The wild ones trot off at 14 m; these only look up when one comes near, and go on eating.
- **Give them something.** "Bjud på löv" (X, the gamepad's RB, a tap) within 22 m of one, so anywhere in the glade: one holds out a leafy twig, and the nearest moose walks up, stops at arm's length and munches it, with a low, pleased grunt. A calf comes quicker than a bull. Walk off and it goes back to the others.
- At the path stands a sign, "Älgparken · inget staket", with how one behaves: walk slowly, stand still, let them come to you.
- A mark on the map (a moose: something to do).

## Rules it keeps

- **It is made up**: no real park's name, sign or place. No money, no shop, no opening hours.
- **Safe for children:** nobody is chased, butted or stepped on. A moose never walks into somebody: it stops 1.9 m off.
- The wild moose's own rules hold for it too (never in a town's core, 60 m from built land, clear of houses, big roads and the railway): `moose.test.ts` looks at every herd, these too.

## How

The park's herds are three more of `makeMoose`'s, marked `tame`, in one tile. `Animals.tsx` lets a tame herd stay, and lets the one that is offered something come. That is each page's own, as all the animals' reactions are: nothing is sent but that one holds out a twig (`give` in `anim`). The others' pages let the nearest free moose come to whoever does, nearly always the same one.

Costs nothing elsewhere: no new draw calls (the moose layer's own), the sign and the glade's few things are one mesh made within 250 m.
