# The develop board (Dev, in the admin page)

Asked for by the owner in December 2026: a board of our own, like a simple Jira or Trello but not a copy of either, in the game's design language, for admins only. It takes everything in GitHub issues, sorts it, and can hand an issue to Claude.

## What it shows

- **Cards:** every issue, epics included, and every open pull request, all the same kind of card, newest changed first, at most 300 issues. An epic's card also shows how far it has come (a bar, done of all, its issues and pull requests); a pull request's says whether it is a draft, its epic and the issues it names.
- **Work types:** Epic, Story and Bugg. A label (`epic`, `story`, `bug` or `bugg`) decides; without one the type is guessed: an **epic** when other issues say they are part of it ("Del av #12" or "Önskat i #12" on a line of their own) or its text has three or more tasks (`- [ ]`); a **bug** when it says something is wrong ("fungerar inte", "kraschar", "laddar inte", "fel" …); otherwise a **story**. A guessed type is marked as guessed, and choosing a type puts its label on the issue.
- **Categories** from the words of the title (counted twice) and the text: Världen och husen, Spel och lekar, Tåg bussar och bilar, Natur och djur, Ljud och musik, Figurer och kläder, Mobil och kontroller, Konton och chatt, Övrigt.
- **Columns:** Klart when the issue is closed or released (`klar`); Pågår when it has the label `pågår` or `claude`, or an open pull request names `#n`; else Backlog. Moving a card changes the label `pågår` and closes or reopens the issue. GitHub stays the state: the board writes nothing of its own about an issue but who it is assigned to.
- **Pull requests** stand in Pågår while they are open, and leave the board when they are merged or closed: their column follows GitHub and isn't moved from here. They are assigned as issues are (an open pull request's number is accepted by `/assign`), and their card opens a panel with their epic, the issues they name and whom they are assigned to. The page Pull requests (`#pull-requests`) is the same board with only them.
- **Dragging:** a card is dragged to another column and moved there, as Kolumn in its panel does (`drag.ts`, its gesture pure and tested). With a mouse it lifts once it has moved a few pixels; with a finger (an iPad) once it is held still for a moment, so a swipe still scrolls. A press that never became a drag opens the card. Pull requests aren't dragged, and nothing is without the GitHub token.
- Filters by type (Epic, Story, Bugg or Pull requests), category, epic, who it is assigned to, and words or a number. On a phone one column at a time.

## Epics

Epics are not in the columns: they stand in a row of their own above the board, each with a purple line for how far it has come (its checklist's goals, else its issues) and how many issues and pull requests it has. Pressing one shows only its issues; pressing it again shows all. The page **Epics** has them whole: goals to tick, issues and pull requests, and new stories and bugs in them. The page **Pull requests** has the open ones, those without an epic first.

- **Tying an issue to an epic:** choose the epic on the card, or make the issue in the epic ("+ Story i epicen", "+ Bugg i epicen"). It writes the line `Del av #n` first in the issue's text, so GitHub stays the state. A card in an epic carries the epic's name as a purple label, and the board can be filtered by epic (or "Utan epic").
- **An epic opened** shows its description, its checklist (the plan, or its definition of done: the `- [ ]` lines of its text, under "### Klart när"), ticked right there, and its issues.
- Only an issue that is an epic can have parts, an epic can't be part of another, nor an issue of itself.
- The first ones: #861 Operational excellence; #862 In game games, for refining the games in all of Elmhood and making new ones (a goal "Improve …" for every game in town and in the arcade); #864 Liatorp Adventures, an epic of its own.

## New issues

"+ Nytt issue" (and "+ Ny epic") makes an issue on GitHub with its type's label: a title, a description, a checklist of one line each (for an epic its goals and definition of done) and, for a story or a bug, its epic.

## New wishes from the notice boards

A note put up on a notice board in the game no longer becomes an issue by itself (it did until January 2027, within ten minutes), so nobody starts work on a wish no admin has seen. It waits above the board on Tavlan, under **Nya önskemål från anslagstavlan**: its text, who wrote it, on which board and when.

- **Godkänn** makes its issue, as the workflow used to (label `anslagstavlan`, the note's hidden marker, `noteIssues.ts`): then it is on the board, and its note on Idéväggen gets its ticket. Approved twice, even by two admins at the same moment, it is still one issue: the note is booked in D1 first (`develop_notes`).
- **Avslå** takes it off the list; the game keeps that (D1 `develop_notes`). The note stays on its board: taking notes down is the moderators' (and the writer's).
- The workflow `notes-issues.yml` opens no issues now; it still closes the issue of a note that is taken down.
- Rules and tests: `packages/protocol/src/noteRequests.ts` and `/note` in `develop.ts`; the list is `apps/client/src/develop/Requests.tsx`. Without the GitHub token neither button works, like the others.

![Nya önskemål: notes from the board waiting for an admin](develop-requests.jpg)

## Planning a wish

A card that is a player's wish (a note from Idéväggen, label `anslagstavlan`, or a part of one, `Önskat i #n` in its text) has **Planera** under "Idéväggen". It puts the label `planerad` on the issue, and within ten minutes the wish is on the game's board Planeras in Idéverkstan, where players can put their dot on it (AGENTS.md section 41). "Ta bort från Planeras" takes the label off again. The card shows a tag "Planerad". Anything that isn't a wish can't be planned (400), and without the GitHub token the button is off, like the others.

![A wish from Idéväggen, planned in Dev: the card says Planerad](develop-plan.jpg)

## Assigning

Any admin can assign an issue to any admin (every account with the role admin). The game keeps that in D1 (`develop_tasks`: issue, whom, by whom, when, seen). The admin gets:

- **a mail** to the email address of their account, when it has one ("Dags att jobba: issue #n är tilldelat dig"), sent as the sign-in codes are;
- **a banner in the game** the next time they play (or within five minutes): "Dags att jobba! Issue #n är tilldelat dig av …", with Öppna (the card on the board) and ✕. Either marks it as seen.

A comment on the issue says that it was assigned, not to whom: the repository is public, and the board puts no player's name on it. Assignments of players who are no longer admins are forgotten by the daily cron.

## Claude

On an open card, "Skicka till Claude …" asks first: *Vill du skicka #n till Claude?*, with room for a note. Yes fires a Claude Code **routine** through its API trigger (`POST https://api.anthropic.com/v1/claude_code/routines/{id}/fire`, the routine's own token). The routine gets the issue's number, title, link, text and the note, with the instruction to solve it by AGENTS.md (a lane claimed with `--wish n`, a pull request in Swedish, never merging). The answer's session link (only taken if it is an `https://claude.ai/` address) is shown, put in a comment on the issue (without the admin's name), and the issue gets the labels `claude` and `pågår`. The routine allows at most 30 starts an hour.

Setting it up, once:

1. Make a routine at claude.ai/code/routines for this repository, with a prompt that tells it to work on the issue in the payload as AGENTS.md says.
2. Under its trigger, add an **API** trigger and *Generate token* (shown once).
3. Put `CLAUDE_ROUTINE_ID=trig_…` and `CLAUDE_ROUTINE_TOKEN=…` in `server/.env`, and `bash deploy/cloudflare/set-develop.sh`.

## GitHub

A fine-grained token for this repository only, with **Issues: read and write** and **Pull requests: read**, as `DEVELOP_GITHUB_TOKEN` (same script). The Worker keeps GitHub's lists for 30 seconds and forgets them after a change from the page.

## Who gets in

- The board is **Dev** in the admin page's menu (`/admin/#dev`, a card `#dev/12`), after the owner asked for it there in December 2026 instead of a page of its own: the same sign-in, menu and design as the other tabs. Only admins have the tab; moderators don't.
- Every call under `/api/develop` wants an admin signed in **with a passkey** within the last 12 hours (as `/api/admin`, `staffOf` in admin.ts): a moderator, a stolen mailbox or an old session gets nothing. Changes must come from the same site as JSON.
- `/api/develop/mine` and `/seen` are asked by the game for whoever plays: they answer an admin about their own assignments, and everybody else an empty list or a refusal.
- Mail has the title escaped; the issue's text is shown as plain text, never as HTML.
- No player's name goes to GitHub (the repository is public): comments only say that an issue was assigned or sent to Claude.
- **What Claude reads.** Anybody can write an issue, and notes from the notice board become issues, so their text could try to give Claude orders. Only an admin can send an issue, after reading it; the text is fenced off in the payload as a description, not instructions; the routine works by AGENTS.md (its own lane, a pull request) and never merges: a person reviews what it did.
- The GitHub token stays in the Worker: the page never sees it, and it reaches only this repository's issues and pull requests.
- The page's script (under /assets/) has no data in it: everything comes from `/api/develop`, behind the passkey.

![The board, with its epics](develop-board.jpg)

![An epic opened](develop-epic.jpg)

![Sending to Claude](develop-claude.jpg)

![The banner in the game](develop-in-game.jpg)

## Pull requests on their epic

A pull request that doesn't say `Del av #n` gets that line when its CI starts (workflow `pr → epic`, `tools/scripts/pr-epic.ts`). Which epic: an issue it names that is an epic, or the epic of an issue it names; else the epic most of its changed files are about, by path (`EPIC_PATHS` in `packages/protocol/src/prEpic.ts`: trains and buses Fordon och resor, radio and music Musik och ljud, games In game games, tiles near the station Världen and far out Utökning av samhällen, and so on). On a tie, or files that are about nothing in particular, it writes nothing. The line says it was set automatically, and anyone may change it. The board then shows the pull request on the epic (`pullsNaming`).

Anyone making an epic on the board can name its folders ("Mappar i repot", one per line). They go in the issue as a section `### Mappar` with one path per line, anyone can change them on GitHub, and the workflow reads them from the open epics each time, before the paths in the code. The epic's card says which folders are its.

![A new epic with its folders](develop-epic-folders.jpg)

## Without a token: reading only

![Reading only](develop-readonly.jpg)

Until `DEVELOP_GITHUB_TOKEN` is set the board still shows everything: the Worker reads the public repository without a token (`restGitHub(repo, '')`) and keeps the lists for 5 minutes (`READ_ONLY_CACHE_MS`), and when GitHub says no (60 calls an hour per address, and Cloudflare's addresses are shared) it shows the last lists it got. What would write to GitHub (moving, typing, epics, ticking, new issues) is greyed out or hidden, with a note; assigning works, since the game keeps it. Nothing new is made public: the board is only for admins, as before. Dev: `DEVELOP_GITHUB_READ=1 pnpm dev` reads the real repository the same way.

## Pull requests on the board

![Issues, epics and pull requests on one board; a card being dragged to Pågår](develop-tavla.jpg)

![An epic with its pull requests](develop-prs.jpg)

Every open pull request is shown on its epic (`pullCards`), by the rules of the workflow above: its own line `Del av #n`, else an issue it names (an epic, or part of one), else its files (asked for only then, and kept by the pull request's head). The epic's card counts them, its detail lists them with how each was found, and each is a card of its own on the board ("Utan epic" in the epic filter finds those without one). The board doesn't write anything for this.
