# Reference-style 3D Atlas
- [x] Replace the flat basemap with pastel extruded states over a dark grid, hover lift and synchronized selection zoom.
- [x] Preserve all heritage/trail pins, story dialogs, check-ins and location controls; add regional exploration and a state panel.
- [x] Verify geometry (12 map tests), real state click/lift, filters, pin story, mobile width, legacy links, zoom and fullscreen story access; final build OK. Rendering audit: 110 draw calls, no geometry warnings or budget issues. Device smoothness remains for the owner to check.

# Unified Heritage Atlas
- [x] Add a smooth 1.2-second camera approach on state clicks, synchronized with subtle elevation; respect reduced motion and cancel for map gestures.
- [x] Verify 7 map tests and browser state-click interaction using a simulated Maps SDK: simultaneous zoom/lift, switching, return to overview, reduced motion and mobile width.
- [x] Move every curated heritage pin onto the main map, retaining site stories and category filters.
- [x] Remove the separate curated map and historical-map feature; update site links.
- [x] Add subtle raised state outlines on selection, preserving Google Maps zoom, pan and attribution.
- [x] Verify all heritage pins and trail-stop merging (3 tests), page filters, removed tabs/timeline, and mobile width; build OK.
- [x] Complete independent review; refresh marker interactions when trail data arrives after the map loads.
- [x] Superseded Google Maps rendering verification: the owner requested a standalone 3D relief map.

# Multilingual corrections
- [x] Sweep shared screens and prevent individual translation callers from clearing other pending text or repeating in-flight requests.
- [x] Fix shared text tracking and language queue/cache.
- [x] Restore native-script translations when Google quota is exhausted.
- [x] Verify switching, navigation, persistence, and Kitab duplication across major sections (Hindi and Gujarati section sweep; Kannada live switching and navigation; all 38 translation-language samples).

# Kitab expansion
- [x] Remove “(India, 2011 mother tongue)” from speaker labels; verified cards and details.
- [x] Add sourced speaker counts for twelve named entries, including Paniya; retain estimate/combined-count labels where necessary.
- [x] Add Sherdukpen's sourced ~4,500 speaker estimate.
- [x] Use the owner's selected Kuruba/Kurumba census-category count, ~24,200; retain scope in supporting records.
- [x] Use consistent simple cards and details, without descriptions or extra metadata.
- [x] Owner-supplied phrases connected for 19 languages; remove speech icons only for Kota, Kurumba, Nocte and Sherdukpen.
- [x] Find and connect sourced Paniya, Toto and Kinnauri phrases; keep their speech buttons.
- [x] Verify updated phrases, enabled controls and Sherdukpen count on cards and details; 35 catalogue tests pass.
- [x] Speaker counts show the number only, no brackets or notes. Galo, Sherdukpen and Sumi counts remain unfilled.
- [x] Add requested missing languages with source-backed facts and no duplicate entries.
- [x] Connect archive and homepage totals to the catalogue; preserve filters and leave the existing heritage-only Atlas pins unchanged (no language pins currently exist).
- [x] Test catalogue rules and verify Kitab filters and homepage count in the preview.

# Echoes search
- [x] Add debounced URL search above categories and clickable author names without changing access rules.
- [x] Run four search-rule tests; verify signed-in URL persistence, empty state, category control, clear, and full-width mobile search.
- [x] Verify Aarav Anand's real results and author-click flow after the requested published/public visibility update.

# Echoes browse and publishing separation
- [x] Public published feed, server search, author pages and private draft rules.
- [x] Separate publishing, editable owner profile, owner dashboard and sign-in return links.
- [x] Verify Aarav results signed out/in, combined filters, author page, mobile layout, publishing return/newest placement, private draft saving, editing/publishing and deletion; temporary test echoes removed.

# Login and password access
- [ ] Check hosted email settings, sign-in, signup confirmation and sign-out.
- [ ] Restore password recovery and correct account password changes.
- [ ] Run auth regression tests and verify access using a temporary account.
