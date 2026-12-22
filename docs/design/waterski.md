# Water skiing at Bökhult (lane core/waterski; wish #793)

**Plan: nothing is built yet.**

- **Starting.** At the jetty in Bökhult: "Åk vattenskidor" (X, RB, a tap). One sits in the water with the handle, a small motorboat pulls away, and one is up after two seconds by oneself. No timing, so an eight-year-old gets up the first time.
- **Who drives.** The game, round a fixed loop west of the jetty, clear of the passenger boat's way. Each skier has a boat of their own, so nobody waits for another. A start waits only while another skier's boat is within 60 m.
- **Steering.** A and D, the stick or the look swing one out to either side of the boat on the rope, a pendulum: far out is fast. Shift: a faster boat. S or Z lets go.
- **The wake.** The boat draws two ridges behind it. Crossing one gives a small hop, Space on it a high one, with a somersault or a spin in the air (the trampoline's moves).
- **Falling in.** Only by landing in the middle of a trick, or by letting go. A splash, one floats, the boat comes round: X goes on, "Till bryggan" ends it. One who does nothing for 15 s is put on the jetty. Nobody is hurt or left out on the lake.
- **Ending.** Letting go near the jetty glides one in. A round is some 1.5 minutes, and one may go on as long as one likes.
- **What others see.** The skier by a new `anim` (`wski`, with the trampoline's names in the air). The boat and the rope are worked out from the skier: the rope is always tight and its length known, so the boat is that far ahead of them on the loop.
- **The server.** Nothing new. The speed (12 to 16 m/s) is far under its limit.
- **The season.** All year, with a wetsuit while the lake is cold (`COLD`), as the wish came in December. Otherwise it would not be there until May.
- **No points, no top list.**

**Reuse.** The way's corners, rounding and even samples come out of `boat/route.ts` into a part of their own that both boats use; so do the wake and the hull's shape. The jetty, the water and the splash are `swim/`'s; somersaults and spins the trampoline's (`tricks.ts`); the prompt `vehicles/ui.ts`; the skis from `elljus/gear.ts`.

**Cost.** Nothing away from Bökhult. A skier near is one boat, a rope and a wake.

## Decided with the maintainer

A boat each, and all year with a wetsuit while the lake is cold. At most 4 boats are drawn near (of the others only the skier); a skier's boat never goes through swimmers or jetties; the touch controls work on an iPad; the server is checked to pass the new anim on. The shared parts of `boat/` come first, in a small pull request of their own.
