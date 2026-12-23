# The graffiti wall

A child wished for a wall to make a tag of one's own on, that goes away after a while (#832). The owner said yes, **with stencils only**. It stands by the skatepark in Älmhult.

## What one does

By the wall "Spraya en tagg" (X, the gamepad's RB, a tap) opens a panel. One picks up to five stencils, gives each a colour, a size and a lean, drags them where they should be, and sprays. The tag lands on the empty place nearest to where one stands. It is one tag a day, by Älmhult's clock. The colours are fresh for a day, then paler day by day, and after seven days the tag is gone.

Guests see the wall. Making a tag is for members, as the notes are.

## Why nothing nasty can be made

- No free drawing, no text, no letters and no digits, neither as stencils nor as a name on the wall (the panel says who made a tag).
- What is sent is six small numbers a stencil, each a place in a list. The server checks every one and keeps nothing else.
- The twelve stencils are compact shapes: none is a circle, a bar, an arrow or a cross, and none is much longer than it is wide, so they don't fit together into one. A mushroom, a rocket, a lightning bolt and a snowflake were left out for that. `stencils.test.ts` measures them: how long to how wide, and how long a straight edge may be.
- A stencil leans 20° at most, so none lies on its side or upside down.
- At most five a tag, on a grid of 7 × 7 places: too few and too coarse to write with.
- A tag stays inside its own place, and no two share one.

What is left is five stars laid out as something. A moderator wipes that, and whoever made it can't make another that day.

## Who can do what

| | |
|---|---|
| Whoever made it | takes it away; the day stays used |
| Anybody else who is a member | reports it, with the form for reporting a player |
| Somebody who has blocked its maker | sees it in plain grey |
| A moderator | wipes it, by the wall or on the admin page; it goes in the log |

A full wall (24 tags): the oldest makes way, once it has been up a day.

## What is kept

In D1, a row a tag: the maker's public id, the day, the time, the place and the stencils. Taken away, the row stays without its stencils until the week is over, so that the day stays used. The daily cron deletes rows a week old. Deleting an account deletes its rows at once, and "Ladda ner mina uppgifter" has them. The privacy page says so.

It costs nothing new: the same database, and `/api/graffiti` is asked for only near the wall, every 30 s.

## How it is made

- The rules and the API: `packages/protocol/src/graffiti.ts`; its table: `deploy/cloudflare/src/graffiti.ts`. The game server has no part in it, so a deploy or an older page can't break a round.
- On the page: `apps/client/src/graffiti/`. The wall is a concrete one with its tags in one picture, two draw calls, made within 120 m and let go beyond 160 m. The picture is drawn again only when the list has changed or an hour has gone.
