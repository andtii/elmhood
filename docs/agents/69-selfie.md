# 69. Selfies (core area `selfie`)

A selfie with one's friends (issue #826): the emote wheel's last one (E, the Hälsa button on a touch screen), "Selfie med kompisarna" in the menu, the gamepad's d-pad down.

| What | Where |
|---|---|
| Where the phone is held, what of the screen is the picture (4:3, upright on an upright screen), the words and the file's name (pure, tested) | `apps/client/src/selfie/frame.ts` |
| Open or not, the countdown, the picture, saving it; who is a friend | `apps/client/src/selfie/state.ts` |
| Taking the picture out of a frame, the card round it with the place's name (the corner's, `hud/where.ts`) and the day, the screen | `apps/client/src/selfie/Selfie.tsx` |
| The phone others see in one's hand (anim `selfie`) | `apps/client/src/selfie/gear.ts`, hung on by `kuller/avatar.ts` |

- It is photo mode (`view.photo`) with the camera pinned (`player/pin.ts`) in the outstretched hand. A, D, the mouse, a finger or the stick turn one round, and so choose what is behind; looking up or down moves the phone. Space (the gamepad's A) counts down from three.
- **Friends** who stand still within 9 m turn to the phone, and two in three wave at the countdown: on the taker's screen alone, nothing is sent and they aren't moved. The others only see that somebody holds a phone out.
- **Nothing is kept or sent by us.** The picture is the page's until it is saved on the device or thrown away; there is no upload and no sharing: keep it that way. No name is on it: name tags and speech bubbles are off while one aims. Whom one blocks isn't drawn.
- Only on one's own two feet and not in a game.
- `jpegOf` (`apps/client/src/canvas.ts`) makes the file, for the photo page too.
