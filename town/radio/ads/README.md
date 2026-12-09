# Ads

Three kinds, all in the same ad breaks (`ads:N` in a station's `clock`):

| Folder | Kind | What |
|---|---|---|
| `parody/` | `parody` | Made-up Älmhult businesses, GTA-style. Fictional names only, never a real company. The banner says **Reklam (på skoj)**. |
| `promo/` | `promo` | The game advertising itself: the idea wall, the event screen, games. |
| `real/` | `real` | Paid spots, later. Rules and template in `real/README.md`. |

Each ad is one Markdown file: frontmatter (where and when it may play, its weight) and a
`## Script` block that `pnpm radio say --ads` renders with the ads voice (`town/radio/radio.json`),
or a delivered audio file for real ads. An optional `## Jingle` block is a short Suno prompt for a
sung tag at the end.

## Policy (all kinds)

No ads for alcohol, tobacco or nicotine, gambling, weapons, political parties, or anything aimed at
children's insecurities. Nothing that mocks real people or real businesses. Parody ads keep it
local, warm and silly. The owner approves every real ad before it goes on air.
