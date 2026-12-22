# The boat between Älmhult and Diö (lane core/boat; wish #794)

**Draft: nothing is built yet.** "Åka båt från Älmhult till Diö."

## Can it go there?

Yes. Möckeln is one lake at one level (136.38 m) in the game from Bökhult's jetty to Diö's. A search over the lake field (`lakesOf`, 30 m steps, at least 12 m from any shore) finds open water the whole way: Bökhult – Möckelns badplats 2 km, Bökhult – Diö some 16 km as the search goes (it moves in eight directions, so the true way is a little shorter). Roughly: north along x ≈ 0 to z ≈ −10600, north-east round the land to (2600, −12900), then south-east to Diö (5190, −10650).

## Recommended: a passenger boat that goes by the clock

A small wooden passenger boat (made up: no real boat's name) goes back and forth and calls at three jetties that are there since #950: Bökhult, Möckelns badplats, Diö.

- **Like the trains and the buses, nothing is sent**: every page works out where the boat is from the shared clock, so all see the same one. It goes day and night, and a sign at each jetty says when it comes next. No tickets, no money.
- **One walks aboard** at a jetty, walks about on deck, sits on a bench, and gets off at the next jetty. Friends travel together, seen aboard.
- **One can jump in** anywhere and swim (#950). Farther out than one may swim, the rail is shut; nobody is left in the middle of the lake.
- **How long:** at 18 m/s (35 knots) the whole way takes some 15 minutes, near what the bus between the towns takes. Slower is prettier but long for a child; so the stop at Möckeln makes a short trip of 2 minutes too.
- Two boats, half a round apart: at most some 17 minutes to wait at an end.

**Reuse:** the buses' riding is close to all of it (a moving floor that carries one, seats, walking about, others drawn where they are aboard, the view from outside, "Stig på" / "Stig av"). It is written for a bus: the part that is the same (a vehicle on a path by the clock with a deck and riders) should be broken out of `buses/` first, in a pull request of its own, with the buses' tests still passing.

**Cost to look at:** the light ground and the lake cells stream at 18 m/s; a train rides faster over the same ground, so it should hold, but it is to be measured. One boat is one mesh near and one far.

## The other way: a boat one steers

A rowing boat or a small motor boat at each jetty, taken like a bicycle and steered by oneself. More freedom, but 16 km of open water to steer for a child, a passenger must be carried by another player's page (a new message, so the server), and boats left all over the lake must go home. A good second step on the same boat model; not the wish.

## Questions

1. The boat by the clock first (recommended), or the one that one steers?
2. Break the riding out of `buses/` first, as a pull request of its own (recommended)? The bus lane should agree.
3. 18 m/s and three stops?
