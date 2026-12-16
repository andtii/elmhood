// Street facts OSM does not have yet, measured on Street View (looked at only, never downloaded or
// traced; AGENTS.md section 5). Keyed by OSM way id. Each entry says where it was seen.
// Better still: add the tags to OSM itself; then the entry here can go.
import type { Tags } from './osm.ts';

export type StreetFix = { tags: Tags; seen: string };

export const STREET_FIXES: Record<string, StreetFix> = {
    // Södra Torggatan along Stortorget (Harabas, Klippcenter, S:a Torggatan 4): a marked bay of
    // parallel-parked cars along each kerb (~2.3 m) and between them room for two cars to pass
    // (~5.5 m): about 10 m kerb to kerb.
    w70011382: { tags: { width: '10', 'parking:both': 'lane', 'parking:both:orientation': 'parallel' }, seen: 'Street View, S:a Torggatan by the kiosks looking west, and 4 S:a Torggatan looking east, May 2026' },
    // Stationsplan past Sydresor and the station: one-way, but a full-width carriageway (two cars
    // side by side), about 5.5 m kerb to kerb.
    w69879254: { tags: { width: '5.5' }, seen: 'Street View, Stationsplan by Sydresor looking south, May 2026' },
    // Norra Parkgatan along the park: one-way, with a row of parallel-parked cars along the
    // right-hand kerb (the houses' side).
    // The cycle tunnel under Hallandsvägen by its second roundabout, and the paths to it: two bicycles wide.
    w1409396037: { tags: { width: '3.5' }, seen: 'Street View, Tulpanvägen by Bäckgatan looking at the tunnel, May 2026, and the aerial view' },
    w70186141: { tags: { width: '3' }, seen: 'Street View, Bäckgatan looking south, June 2026, and the aerial view' },
    w70186143: { tags: { width: '3' }, seen: 'Street View, Tulpanvägen by Bäckgatan, May 2026, and the aerial view' },
    w70186140: { tags: { width: '3' }, seen: 'Street View, Bäckgatan looking south, June 2026, and the aerial view' },
    w69879260: { tags: { 'parking:right': 'lane', 'parking:right:orientation': 'parallel' }, seen: 'Street View, 5 Norra Parkgatan looking north-west, May 2026' },
    // Gölshult: OSM has the road in a tunnel under the Olofström branch. The ground is flat there, within 0.1 m for 40 m
    // around and as high as the track, and a street meets it 8 m from the track: it crosses the rails on the level.
    w70013845: { tags: { tunnel: 'no', layer: '0' }, seen: "Lantmäteriet's ground every 2 m (Markhöjdmodell), read December 2026" },
};
