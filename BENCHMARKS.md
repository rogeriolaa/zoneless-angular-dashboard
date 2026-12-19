# Bundle benchmarks: with and without Zone.js

Measured on 2026-12-13 with production builds (`ng build --configuration production`)
of this exact application, changing only the change-detection setup.

- Angular 22.3.3 (`@angular/core`, installed from `^22.3.0`), Angular CLI 22.3.1, TypeScript 6.0.3
- Node.js 24.22.1, npm 10.9.4
- Zone.js variant used `zone.js@0.16.4`

## Results

| | Zoneless (this repo) | With Zone.js | Difference |
| --- | ---: | ---: | ---: |
| `main` chunk (raw) | 160,952 B | 163,429 B | −2,477 B |
| `polyfills` chunk (raw) | — | 36,588 B | −36,588 B |
| Initial total reported by the CLI (raw) | 161.01 kB | 200.07 kB | **−39.06 kB (−19.5%)** |
| Initial total, CLI estimated transfer size | 46.96 kB | 59.34 kB | **−12.38 kB (−20.9%)** |
| JavaScript, gzip -9 | 52,555 B | 66,095 B | **−13,540 B (−20.5%)** |

Two things are worth noticing:

1. Most of the saving is the `polyfills` chunk disappearing — that is Zone.js itself.
2. The `main` chunk also shrinks by about 2.5 kB, because the Zone.js-based
   change-detection code (`NgZone` and friends) is no longer reachable and gets
   tree-shaken out.

These numbers are for a small app. In a larger application the absolute saving
from removing Zone.js stays roughly the same (it is a fixed-size library), so
the percentage will be smaller. What scales with app size is the other benefit:
change detection no longer re-checks the whole tree after every async event.

## How to reproduce the Zone.js variant

Starting from this repository:

1. `npm install zone.js`
2. In `src/app/app.config.ts`, replace `provideZonelessChangeDetection()` with
   `provideZoneChangeDetection({ eventCoalescing: true })` (both from `@angular/core`).
3. In `angular.json`, add `"polyfills": ["zone.js"]` to the build options
   (`projects.zoneless-angular-dashboard.architect.build.options`).
4. `npx ng build --configuration production` and compare the "Initial total" line.
