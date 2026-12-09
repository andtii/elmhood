# Real commercials

Nothing here yet. This is where paid spots go once Elmhood sells radio time. The scheduler treats a
real ad like a parody one (same ad breaks, same weights), with these extra rules:

- **On air only when** `approved: true`, `status: approved` or `live`, and today (Swedish date) is
  within `from`..`to`. Outside that window the ad is skipped and a parody or promo takes the slot.
- **Limits**: `maxPerHour` and `maxPerDay` per station; never the same ad twice within
  `ads.sameAdGapMinutes` (town/radio/radio.json); at most `ads.maxSecondsPerHour` of ads an hour.
- **Labelled**: while it plays, the now-playing banner says **Reklam · <advertiser>** and shows the
  `link` button if there is one. Swedish marketing law (marknadsföringslagen) requires advertising
  to be recognisable as advertising, so a real ad is never shown as a song.
- **Deterministic**: like everything on the radio, which ad plays in which break is a function of
  the clock and this folder, so every listener hears the same ad and plays can be counted after the
  fact (see "Counting plays" in docs/design/radio.md).

## Adding one

1. `cp _template.md <advertiser>-<campaign>.md` and fill in the frontmatter.
2. Either write the script (we voice it with the ads voice: `pnpm radio say --ads`) or put the
   advertiser's delivered file in with `pnpm radio add <file> --ad <id>` (it gets the same loudness
   treatment as everything else).
3. The owner listens, sets `approved: true`, `approvedBy`, `status: approved`, and merges.
4. When the campaign is over, set `status: ended` (keep the file: it's the record of what aired).

Private details (prices, contracts, personal contact info) don't go in this public repo.
