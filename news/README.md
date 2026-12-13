# News

What is new in the game, for the players: one `<slug>.json` per pull request and a picture
`<slug>.jpg` beside it (1280 x 720). They go into the client's build, so a piece of news is seen
exactly when what it tells of is live. Make them with `pnpm news new` and `pnpm news picture`:
AGENTS.md section 41.

Swedish, one or two short sentences that say what one can do now. Nobody's name, no holidays.

Each picture has a small one beside it, `<slug>.small.jpg` (320 x 180), for Historiken's wall and
lists: `pnpm news picture` makes both, `pnpm news small` makes the small one of a JPEG of your own.
What went live before the news check is told afterwards with `"history": true` (`pnpm news new
--history --on <day> --kind <kind>`): only Historiken shows it.
