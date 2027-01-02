# 41. Wishes and news (core area `wishes`)

What players wish for on Idéväggen (section 18) can be followed until it is in the game: Planeras,
Byggs nu, Nytt. **GitHub is the state and nobody reports anything**: the work itself moves a wish.

| Where the wish is | What makes it so |
|---|---|
| Idéväggen | Somebody puts a note up. It waits in Dev (`/admin/#dev`, "Nya önskemål") until an admin approves it: then it gets an issue (label `anslagstavlan`), whose number is its ticket. Avslå takes it off that list; the note stays up |
| Planeras | The owner puts the label `planerad` on the issue on GitHub, or any admin with Planera on its card in Dev (`/admin/#dev`). Nobody else does that |
| Byggs nu | You start: `pnpm wt new <lane> --wish 217` writes the number in your claim |
| Byggs nu, "Testas" | Your pull request is open (not a draft) |
| Nytt | `pnpm release` has put it live, with your file in `news/`; it says so on the issue, and closes a planned one with the label `klar` |

**What you do:**

1. From a wish: `pnpm wt new <lane> --agent <you> --wish <issue>`. Not from one, but players will notice it: `--what "Minigolf"`, a few words of Swedish. In a lane you hold already: `pnpm claim <lane> --agent <you> --wish <issue>`. A claim that says neither isn't on the board (tiles being detailed, repairs).
2. Before the pull request: `pnpm news new <slug> --title "Diskgolf på nio hål" --text "Kasta ensam eller i grupp." --wish 217 --at x,z,yaw`. Title at most 48 characters, text at most 200: what one can do now, in plain Swedish. `--at` is where "Ta mig dit" takes the player. Nothing outside Älmhults kommun: neither `at` nor a place named (`beyondProblems` in `tools/scripts/newsFiles.ts`, tested).
3. Its picture, with `pnpm dev` and `pnpm run server` running: `pnpm news picture <slug> --from x,z,bearing[,up[,fov]]` (`--time`, `--date`, `--weather`; `--walk 3` walks in first and looks with the player's eyes). **Look at it.** A JPEG of your own, 1280 × 720, does too: of the game only, never a photo job's.
4. Players won't notice the change? No file, but a line in the pull request's text: `Nyhet: ingen, <why>`. CI's `news` job wants one or the other. It reads the text as it is now: edit it and run the job again.
5. Optional: `--kind game|place|vehicle|sound|voice|life|sky|play` says what it is about, for Historiken's filters.

**Historiken**, in kommunhuset beside Idéverkstan, keeps every piece of news there has been: a timeline
wall of cards (by day while the history spans a month, then by month) and a kiosk to browse it by kind
and words, with "Ta mig dit". What went live before the news check is told afterwards: `pnpm news new
<slug> --history --on <merge day> --kind <kind> --at x,z,yaw` (and a picture). Such a file has
`"history": true`: only Historiken shows it, never Nytt, and `pnpm release` never tells its wish.
Every picture gets a small one beside it (`<slug>.small.jpg`, 320 × 180, made by `pnpm news picture`,
or `pnpm news small` for a JPEG of your own): the wall and the lists show those (else the large one).

| What | Where |
|---|---|
| The state worked out from GitHub's issues, pull requests and claims; reading it in the game (pure, tested) | `packages/protocol/src/wishes.ts` |
| Working it out and putting it on the branch `wishes` (one file, one commit): when a label, a pull request or `main` changes, when somebody claims for a wish, and every 10 minutes | `tools/scripts/wishes.ts` (`--print` shows it), `.github/workflows/wishes.yml` |
| `GET /wishes`: that file, read at most once a minute and only while somebody asks | `WishesFeed`, run by the Worker's Durable Object and in dev by a Vite middleware (`devWishes`; `ELMHOOD_WISHES=<file>` shows one of your own) |
| News files: what they hold, what is wrong with one, whether a pull request has any (pure, tested) | `packages/protocol/src/news.ts`, `tools/scripts/newsFiles.ts` |
| `pnpm news`; the picture | `tools/scripts/news.ts`, `newsPicture.ts` |
| `/news/news.json` and the pictures, in the client's build: news is seen exactly when what it tells of is live | `newsFiles()` in `apps/client/vite.config.ts` |
| What a release tells the issues (pure, tested) | `tools/scripts/wishesDone.ts` |
| What the boards show and where on them; how far a note's wish has come (pure, tested) | `apps/client/src/hall/boards.ts` |
| Historiken: sorting and grouping by day or month, kinds, words, the wall's cards, the kiosk's reach (pure, tested); drawing the wall and the kiosk, made only near the room; the full-screen view | `apps/client/src/hall/history.ts`, `historyDraw.ts`, `History.tsx`, `HistoryView.tsx`, `historyUi.ts`; the room's `history` and `kiosk` screens in its tile's `halls.ts` |
| Drawing them on canvases; the boards in the scene; N and O in front of them; asking for `/wishes`, the dots and the news | `apps/client/src/hall/draw.ts`, `Screens.tsx`, `ScreenHud.tsx`, `wishes.ts` |
| Dots on planned wishes, `/api/dots` (pure but for its store, tested); its D1 table, tested on SQLite | `packages/protocol/src/dots.ts`; `deploy/cloudflare/src/dots.ts`, `tools/scripts/dots.test.ts` |
| The middle of town on a table, 1:500: its ground and houses, made with the town map; drawing it, the flags and the lights | `townModel` in `tools/scripts/mapimage.ts`; `apps/client/src/hall/townModel.ts` |
| Where they hang: `screens` and `model` of a tile's hall | `town/tiles/+0_+0/halls.ts`, types in `apps/client/src/hall/types.ts` |

- A note often holds several wishes. Planning one of them: make an issue of its own with `Önskat i #217` on a line of its text and the label `planerad`; the card shows that note's writer.
- **Hiding a note**: the label `dold` on its issue (open or closed) takes it off Idéväggen for everybody within some minutes; take the label off and it is back. The note is kept, so its issue stays as it is. `/notes` leaves it out (`WishesFeed.hidden`); `/notes?all=1` has it, which `notes-issues.ts` reads.
- A planned wish stays on Planeras when its note is taken down. Work nobody has pushed to for a day leaves Byggs nu, and the wish goes back up on Planeras; an open pull request keeps it there.
- The repository is public, anybody can write an issue: only labels, claims and merges count, which take write access. The game never asks GitHub's API, and there is no key or webhook.
- **The boards.** Planeras holds 20 cards; looking at one, N (or a tap) puts your dot on it or takes it off: one per account and wish, guests see them only, and only how many there are is ever told. Byggs nu calls two at a time, each ticket to its "lucka"; what comes from no wish says NY. Nytt goes round the six newest pieces, 12 s each, and O takes you there. A note on Idéväggen wears its ticket, and its card says how far its wish has come. The table has a flag where each piece of news is and a blinking light in every tile somebody builds in.
- What is up goes by the shared clock, so all see the same. A board's canvas is drawn only when what it shows changes; the client asks only near a hall that has them, every 30 s.
- **Few calls**: all workflows share 1,000 calls to GitHub's API an hour. What git can fetch isn't asked for there (`tools/scripts/wishesRead.ts`, tested: some 4 calls a run); a script with the workflow's token goes by `workflowGitHub.ts`, which ends with a warning, not red, when they are used up.
- `wishes.yml` can write to the repository and runs when a pull request's CI starts (`workflow_run`), always main's own code: never let it check out or run a pull request's.
