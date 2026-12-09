// Street facts OSM does not have yet, measured on Street View (looked at only, never downloaded or
// traced; AGENTS.md section 5). Keyed by OSM way id. Each entry says where it was seen.
// Better still: add the tags to OSM itself; then the entry here can go.
import type { Tags } from './osm.ts';

export type StreetFix = { tags: Tags; seen: string };

export const STREET_FIXES: Record<string, StreetFix> = {
    // Södra Torggatan along Stortorget (Harabas, Klippcenter, S:a Torggatan 4): one driving lane
    // with a row of parallel-parked cars along each kerb.
    w70011382: { tags: { 'parking:both': 'lane', 'parking:both:orientation': 'parallel' }, seen: 'Street View, 4 S:a Torggatan looking east, May 2026' },
};
