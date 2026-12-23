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

## Water and motion (#871, design)

The lake bed gives us depth, the far blocks give us lake area and the sky already eases
wind speed and direction. Use those inputs with the server clock. Keep each travelling
wave fixed in world coordinates and change its strength as the wind turns. Rotating
a whole lake around the station would send waves racing past Diö.

### From the bank

```
eye     low sight line --------------------------- sky colour
   \    high sight line
    \   tea brown       green-brown         deep blue
sand \___~___~__~___/\____/\_____/\_________________ far
          \ stones      \_________ lake bed
```

Only the near surface needs enough vertices to lift. Ease displacement away before
the coarse water starts. Use the existing sky light and sun, with small ripples and
rain in the normal. Let the bottom show in the shallows. From below, light comes
through overhead and the underside reflects more towards the horizon. Swimming
owns the underwater view tint, breath and camera transitions.

### From the deck

```
        level horizon  --------------------------
           eye o            bow rises
    stern ____|______________/
       ~~~^~~~~~~~^~~~~~~~~^~~~~~    samples across the beam too
```

Take the mean under the hull and the differences fore and aft and across it.
A long hull spans short chop. Speed adds bow lift and turn rate gives bank.
Keep the existing route and stop times. The deck, solid boxes and people use
one frame, with the camera looking towards a steady horizon.

### From the water

```
                 /\       bow spray
                |  |
               /|__|\
             /   ::   \    diverging crests
          .     .  .     .  broken bubbles and fading wash
```

Both kinds of boat use the same hull response and wake, scaled to their size.
Keep the foam separate from the hull so it stays on the lake. A swimmer feels
the passing crest as a small change of level. Pools have none of this.

### What the original game showed at Bökhult

In the five departure frames the wake starts as two straight white strokes.
The jetty casts a shadow but its piles have no contact with the moving water.
From the lake bed there is nothing between the camera and the sky. From above,
Broka sjö and Möckeln have the same blue surface. Aboard, the windows are
black rectangles. The fenders are small boxes and the lights have no holders.

### Surface implementation

The sky already smooths speed and direction. The positive squared projections
onto eight fixed directions sum to two. That makes the maximum crest independent
of heading. Depth suppresses the lift at land. Lake area estimates the room for
the wind to work, with the smaller area used for lakes at identical centimetre
levels. This is an approximation, particularly in sheltered bays.

The light cells and town polygons share one material and one mesh builder.
Only cells near the eye borrow a finer mesh. The final vertices outside the
moving patch lie flat. At distance the material returns to the original blue
and the far palette still matches. Neither side needs another scene render.
The lake bed and sand already exist. Blending exposes them in shallow water,
with more reflection towards the horizon. Only the water draws the underside.
The swimmer controls the tint of the world seen from below.
