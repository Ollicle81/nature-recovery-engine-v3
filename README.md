# Nature Recovery Engine v3

An interactive 3D isometric view of the [Nature Recovery Opportunity Engine](https://ollicle81.github.io/nature-recovery-engine-v2/).

Live: https://ollicle81.github.io/nature-recovery-engine-v3/

## What it does

- Runs the real v2 engine on four preset places (Brighouse and the Calder, Somerset Levels, South Downs at Lewes, Wareham heaths) and draws the result as a low-poly diorama.
- Three states: **Today**, **With new habitat** (proposals highlighted, existing vegetation muted) and **Future condition** (proposals blended in naturally).
- Priority species shown as little icons by group (bird, rabbit, frog, lizard, fish, butterfly, snail, spider, mushroom, plant, paw). Threatened species only by default.
- Search any postcode, town or grid reference in England (live Natural England, Environment Agency, BGS and GBIF data; works on the hosted copy only).
- Tap a site pin for its card, and open a **proposal report** for each site (why, what to do, ground, flood zone, species to design for, checks) with a copy button.

Terrain heights, trees and buildings are stylised, not surveyed. Habitat, sites, corridors and species are model output from open data (Natural England, Environment Agency, BGS, GBIF).

## Files

- `index.html`: the built single-file page (what GitHub Pages serves). Loads three.js r160 from jsDelivr.
- `src/`: template, CSS, app code, the v2 `engine.js` and `d3-contour.js`.
- `build.py`: bundles `src/` and the v2 preset data into `index.html`. It expects the v2 repo files in `/home/claude/v2src/`, so adjust `R` at the top to point at a local copy of [nature-recovery-engine-v2](https://github.com/Ollicle81/nature-recovery-engine-v2).
