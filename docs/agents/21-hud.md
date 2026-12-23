# 21. HUD (core area `hud`)

| What | Where |
|---|---|
| The design: zones, rules, desktop and phone mockups | the "Elmhood HUD redesign" canvas (ask the owner for the link) |
| The layout by zones: A you (top left), B one banner (top centre), C the toolbar (top right), D one open panel (under the toolbar; a bottom sheet for the menu on a phone), E one prompt (bottom centre), F the voice chip (bottom left) | `apps/client/src/App.tsx` (`Hud`), `apps/client/src/hud/hud.css` |
| You, where you are (📍 a game's place, the street and a place by it, the lit track; pure, tested: `hud/where.ts`; a new place shows the corner for 4 s even in calm mode) and the debug readout (F3, `?debug=1`, always in `pnpm dev`; the performance overlay takes its place) | `apps/client/src/hud/Corner.tsx` |
| The performance overlay (Prestanda in the menu, `?perf=1`): fps, hitches and what made them, what is drawn, ms by system, "Kopiera rapport" | `apps/client/src/meter/` (`Meter.tsx`, `meter.ts`; the frames' arithmetic in `frames.ts`, pure, tested); "Mät", what each part of the picture costs on this device (`trial.ts`, `parts.ts`, tested) |
| The toolbar: search, map, menu, and one button for what is here (the chat you are in, else departures at the station, buses at a stop; pure, tested) | `apps/client/src/hud/Dock.tsx`, `context.ts` |
| The one panel slot: trains, buses, games, chat, radio, account, menu, help; opening one closes the other | `apps/client/src/hud/panels.ts` |
| The menu (everything not on screen) and help (H: every key, or what the fingers do) | `apps/client/src/hud/Menu.tsx`, `Help.tsx` |
| Calm mode (the corners fade while you walk; the rule is pure, tested), photo mode (P), the first-visit hints | `apps/client/src/hud/Calm.tsx`, `calm.ts`, `view.ts` |
| Touch: joystick, Hoppa, Spring, the mic (on / off), Hälsa round the bottom right corner; pick up / throw as a prompt | `apps/client/src/touch/TouchControls.tsx`, `touch.css` |
| Whose X is where several things offer something on it (a bicycle by a portal): one order, `X_ORDER`, read by the key and by every prompt (pure, tested); what each does, and when it is here: `ways` in `player/Player.tsx` | `apps/client/src/hud/xTurn.ts` |
| "Dela vyn" in the menu: a link to where one stands and what one looks at (`?pos=x,z,yaw,pitch`), made only when it is pressed, with nothing else in it; not in a game nor aboard anything. Writing and reading such a place, for links, what a device keeps of it and the reports (pure, tested); handing any link to a phone's share sheet or the clipboard (the songs' too) | `apps/client/src/share/view.ts`; `pos.ts`; `link.ts` |
| The overlap check | `apps/client/src/hud/boxes.ts`, `tools/scripts/hud-overlap.ts`, `hud` in `browser-check.ts` (section 17) |

- A key of the game's isn't one typed in a field: ask `gameKey(e)` (`hud/panels.ts`; not a held key either) or `typingIn(target)` (`hud/typing.ts`).
- A feature gets a slot, not a position: a panel opens with `openPanel('<id>')` (add the id to `PanelId`), a toolbar or menu entry goes in `Dock.tsx` / `Menu.tsx`, a banner uses `top: var(--banner-top)`, a prompt `bottom: var(--prompt-bottom)`: its button is `PromptButton` (`hud/PromptButton.tsx`), shown while `promptFree(ctx).free` (`hud/promptFree.ts`: what else has the place; a new prompt that others must give way to goes in there). **A prompt with X** gets a line in `X_ORDER` and in `ways`, shows only while `myTurn('<it>')`, and its tap does its own thing (`tapX`), never the key's: it says only whether it is near, not what else is. Never place a HUD piece with its own pixel offset: the `hud` browser check fails when two pieces meet.
- **In a game the bar has the top right corner** (section 36): the town's corners, the voice chip and the touch mic button are away meanwhile, by one rule (`body.in-game` in `games/gamebar.css`), and calm mode never hides it.
- Only search, the map and the menu are always on screen. Everything else is in the menu, and its key works without it (T, B, L, C, K, E, F, V, P, U, H, F3). Labels are Swedish.
- Calm mode is on by default and can be turned off in the menu (`elmhood:calm` in localStorage). It never hides the touch controls, a prompt, a banner or an open panel, nor the voice chip while you talk.
- What a device remembers (a setting, the name, the place) goes through `apps/client/src/storage.ts`, never `localStorage` itself: a browser may refuse it by throwing.
