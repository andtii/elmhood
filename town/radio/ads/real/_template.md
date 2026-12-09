---
# Copy this file to real/<advertiser>-<campaign>.md (lower case, a-z 0-9 and -), fill it in.
id: example-campaign
kind: real
advertiser: "Företagsnamn AB"          # legal name, shown in the banner: "Reklam · Företagsnamn AB"
contact: ""                             # who to ask about this campaign (not committed if private: put it in the order instead)
order: ""                               # your order / invoice reference
category: retail                        # retail | food | events | services | local-gov | other (see the policy in ads/README.md)
stations: [mockeln, pendel]             # where it may play (stations with "ads": true)
dayparts: [morning, day, evening]       # morning 05–10, day 10–17, evening 17–23, night 23–05
from: 2027-01-10                        # first day on air (Swedish date, inclusive)
to: 2027-02-07                          # last day on air (inclusive)
maxPerHour: 1                           # per station
maxPerDay: 6                            # per station
weight: 3                               # share of the ad breaks among eligible ads (parody ads have 1–2)
link: "https://example.se"              # optional, https only: shown as a button on the banner while it plays
audio: script                           # script: we voice it from the script below | file: the advertiser delivers a finished spot
file: ""                                # when audio: file — a WAV/MP3 we add with `pnpm radio add <file> --ad <id>`
approved: false                         # true only when the owner has approved script/audio AND the order is signed
approvedBy: ""
status: draft                           # draft | approved | live | ended
---

# Example campaign

What the advertiser wants to say, the offer, anything to avoid.

## Script (ElevenLabs, ads voice) — when audio: script

```
[cheerful] Text på svenska, 15–30 sekunder uppläst. Säg vem som annonserar.
```

## Notes

- Length: 15, 20 or 30 seconds.
