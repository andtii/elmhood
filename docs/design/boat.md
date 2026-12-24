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
    \   dark water      wind patches        far blue
sand \___________________________________________ surface
          \ stones      \_________ lake bed
```

The existing sky and sun light the ripples and rain. Wet sand darkens at
the edge. The opaque underside is visible on a dive. Swimming owns the
underwater tint and camera transitions.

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

Light cells and town polygons keep their original flat meshes. Both use the
same opaque material. The bed supplies depth for physics and is hidden from
above. The wave slopes fade between 20 and 85 metres, leaving broad gusts
in the brightness and roughness. The colour meets the far palette at 125 m.
The tablet trial ruled out the finer moving mesh and transparent shallows
for this version. Neither side needs another scene render.

### Riding the waves

Each hull samples the shared surface under its centre and towards its
four ends. The sample time lags the clock by 35 ms per metre of half-length.
At speed the hull bridges short waves and the bow rises. The curvature
of the existing track sets the bank. Position, stops and timetable stay
on the same clock. A person stands upright with feet carried by the deck.
The camera follows less of the vertical motion and keeps the horizon level.
The tow point in plan and the skier's position still come from the rope
calculation in `Ski.place`.

### Wake and wash

Each visible hull has a single dynamic mesh. Two crests and a strip of foam
start at the transom. Rows follow seven seconds of the ferry timetable or,
for a ski boat, the known tow lane at the speed inferred from successive
positions. The latter is approximate in turns and while accelerating.
The tow length and the skier's existing cross-section set the ridge the
skier meets. Foam and spray share the same buffers. `surfaceAt` adds the
passing crests to the wind surface for swimmers. The hull samples only
the wind so it cannot lift itself on its own wake.

### Small ponds

A small pond in town can have a complete outline but no entry in the lake
table. Follow its bank and any islands across the ground triangles. Set
the surface two centimetres below the lowest crossing and use the lake
bed and material already drawn in town. Leave incomplete outlines and
crossing paths alone.

### A brook in the woods

The map paints damp land ten metres at a time. Where the water is too
narrow for a lake, join adjacent wet pixels, smooth the bends and vary
the width within that corridor. The local grade gives a direction where
the map has no recorded current. A break in the data can interrupt it.

Cut the bank outlines from the ground like cellar drives. Lay the dark
bed, wet earth, moss and grass against the same terrain triangles. The
water runs about 30 cm below the rim with about 12 cm to wade through.
The collider and height lookup use the same bed. Where an end points
into a road, bring it up to a concrete pipe in the verge. The pipe is
scenery. The road stays continuous.

A curve follows the direction at each end of a reach. Shorter sections
in bends and a little sideways movement between ends break up the grid.
The worker colours the banks at the vertices, fading peat brown into
grass along the rim. They share the land's grain. The sign of the shore
weight separates brook colour from lake level, so banks skip the lake's
per-pixel stones, wet sand and silt.
The water uses four samples of the mapped woodland across each section
to dim the sky reflection. The lit gravel still shows near the edge.
Select whole clumps of sedge and stones by position so a busy cell
doesn't spend its entire planting budget along the first few bends.
The strips extend into the next map block using the land pixels already
read for lake levels. Only places where both blocks have mapped water
connect. The creek ends where a full town tile takes over.

The forest floor draws sedge and stones on the cut surface within 25 m.
Culverts join the road batch. The renderer sorts ground by view.
The worker folds redundant corners into their neighbours where the bank
is straight enough. It keeps the cell borders fixed. Feet and eyes use
the same close mesh. When no reach in the cell is near enough to show
water, the same vertices carry a coarser index in the same draw. Moving water joins the lake mesh
within about 64 m. Beyond that the bed alone carries the channel. A paler strip suggests the bed
under the shallow edge. It stays opaque, and only the shader moves the
current. No channel data goes to the server.

Computers and tablets draw these brooks. On the lightest profile
(`LITEST`), narrow water stays damp meadow. The worker skips the
channel, bed, culverts and bank planting. Lakes stay on every profile.
A walker seen from another profile stands on the viewer's local surface
when the received foot height matches the other ground. This affects
only the figure drawn here. Jumping, riding and swimming keep their own
height, and the server receives the same positions as before.
