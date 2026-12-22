# The boat between Älmhult and Diö (lane core/boat; wish #794)

"Åka båt från Älmhult till Diö."

**Built**, as decided with the maintainer: a passenger boat that goes by the shared clock (not one that one steers), what riding a bus and a boat share broken out of `buses/` first (#963), 18 m/s, three stops.

## The way

Möckeln is one lake at one level (136.38 m) from Bökhult's jetty to Diö's. The way was found by a search over the lake field for the one farthest from every shore: over 100 m, but for the sound by Diö, where it is some 90. The two directions keep 60 m apart. It is a list of corners in `boat/route.ts`, rounded there.

| From | To | Length | Time |
|---|---|---|---|
| Bökhult | Möckelns badplats | 2.2 km | 3 min |
| Möckelns badplats | Diö | 15 km | 15 min |

## What it does

- A small wooden passenger boat, made up: no real boat's look or name. It is drawn in one mesh.
- Two boats, half a round apart, a round in 40 minutes: so they leave on whole minutes, and Bökhult and Diö at :00, :20 and :40. A sign at each jetty and a line for whoever waits there say when. Day and night, no tickets, no money.
- One walks aboard, or presses "Stig på", walks about, sits down on a bench (Z), looks at it from outside (V), and gets off at the next jetty. Whoever stays aboard goes round.
- It is slow by the jetties. Its gate opens only there, where whoever jumps in can swim ashore (`REACH`, 70 m); out on the lake nobody gets over the rail.

## What is shared

`vehicles/` (its frame, its rider, the others aboard, the prompt), `physics/movingBoxes.ts`, the view from outside (`rideview/`), the jetties and the swimming (`swim/`), the place aboard and the seat as a train's rider sends them (`aboard`: no change to the server or the messages).

## A next step

One to steer oneself (a rowing boat at each jetty, taken like a bicycle). A passenger in it would be carried by another player's page, so it needs the server.
