# 67. The flashlight (core area `flashlight`)

A light in the hand for dark evenings: Q, the gamepad's d-pad up, the button with the lamp on a touch screen, "Ficklampa" in the menu.

| What | Where |
|---|---|
| On or off (kept on this device, `elmhood:flashlight`), when it is of use, where it is held (tested) | `apps/client/src/flashlight/state.ts`, run by `player/Player.tsx` |
| Its light: one cone in the light every lit surface already takes from the lamps, no light source and no shadows | `torch`, `torchWay` in `apps/client/src/sky/worldShading.ts` |
| The lamp in the figure's hand, ours and the others' | `flashlight/gear.ts`, through `Avatar.torch` |
| The others' light: a patch on the ground and a glare, the cars' own (`Beams`, `Glare`, `pointsAt` in `sky/headlights.ts`) | `flashlight/others.ts`, used by `net/RemotePlayers.tsx` |

- It exists only in the dark (`light.night` over `DARK`): by day there is no button, the key does nothing and nothing is worked out. Left on, it goes out at dawn and is lit again in the evening. Off, it costs one comparison a pixel at night, inside what the lamps do.
- In the taxi one drives the same cone is its headlamps (`headlamps`), whether the flashlight is on or not; `shining()` is then false, so nobody sees a flashlight.
- The others see it from `torch: true` in the player's state, sent only while it shines. It says nothing but that.
- Not in a train or a bus, nor behind a game's own picture (`frozen`), where Q is the game's. It shines through walls: there are no shadows of it.
- Look at it: `?time=23`.
