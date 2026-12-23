# 46. Badminton (core area `badminton`)

See `docs/design/badminton.md`. Singles in Klöxhult, first to seven. The board keeps its court. The game runs on the shared match engine at 60 Hz with 30 frames a second. The server owns the score, seats, computer stand-ins, flight and restart state. The browser leads only its own feet.

- `packages/sports/src/badminton.ts` holds the step, seeded computer, pack and flight. The landing ring uses the actual endpoint. Automatic diagonal service and contact, late lift, a clear by default, drop or jump smash by choice.
- `apps/client/src/badminton/` has the follower view in frame.ts, controls in session.ts and the lazy room in Hall.tsx, hall.ts and room.ts. From the side across a wide screen and behind our end on a phone. Reduced motion keeps the camera still.
- Run with arrows, WASD, stick or drag. Space / A / left button for smash, E / X / right button for drop. Aim across at contact. Touch uses the stick and two buttons.
