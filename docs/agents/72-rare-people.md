# 72. Rare townsfolk (core area `rare-people`)

One grown resident in a hundred and twenty is somebody out of the ordinary (issue #676): Kråkan (a black bird who flaps), Sportisen (always jogging, with a headband), Glittret (in gold, dances) and Rymdis (in a space suit). Names and looks are the game's own: no film, comic or real person, here or in a new one.

- Who is, what they wear, how they go and what they do: `apps/client/src/townsfolk/rare.ts` (tested); drawn by `Townsfolk.tsx` as any figure, in a costume of `kuller/costume.ts`.
- **They are townsfolk** (section 27): the same walks at the same places on every page, from the resident's number, as the snowmen are. Never a child, nor anybody on a bicycle or with company. Nothing is sent.
- When the player comes within 7 m they stop, turn and do their thing for a few seconds, at most every 40 s: each page's own, like a wave. The first time each is seen a line says so (`elmhood:rare-folk`, on the device).
- Dev, in any build: `?rare=all` makes every grown one on foot rare, and every car.
