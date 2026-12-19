# Zoneless Angular Dashboard

A small Angular 22 dashboard that runs **without Zone.js**. It is the companion
code for the Medium article *"I Removed Zone.js From an Angular App. Here's What
Actually Broke."*

The app is a migration task board: tasks live in a signal-based store, the stats
are `computed()` values, persistence happens in an `effect()`, and components talk
to each other through `input()` / `output()`. At the bottom there is a "migration
lab" with five async patterns that break without Zone.js — `setInterval`,
`setTimeout`, Promise/`fetch`, an external `window` resize listener, and an RxJS
`subscribe()` — each shown broken (plain property mutated from the callback) next
to its fix (signal, `toSignal()`, or `markForCheck()`).

## Run it

```bash
npm install
npm start        # dev server at http://localhost:4200
```

Other scripts:

```bash
npm run build    # production build into dist/
npm test         # unit tests (Vitest, zoneless TestBed)
```

Requires Node.js 20+ (developed and measured with Node 24, Angular 22.3).

## What this project demonstrates

| File | What to look at |
| --- | --- |
| `src/app/app.config.ts` | `provideZonelessChangeDetection()` — the switch. Default since Angular 21, spelled out here for clarity. No `zone.js` in `package.json`, no polyfills in `angular.json`. |
| `src/app/tasks/task-store.ts` | State in `signal()`, derived state in `computed()`, persistence side effect in `effect()`, immutable updates. |
| `src/app/stat-card/stat-card.ts` | Signal inputs with `input.required()` and `OnPush`. |
| `src/app/task-item/task-item.ts` | Presentational component: `input()` in, `output()` out, no own state. |
| `src/app/task-form/task-form.ts` | Local form state in signals; template listeners still schedule change detection. |
| `src/app/migration-lab/migration-lab.ts` | Five broken-vs-fixed pairs: `setInterval` clock, `setTimeout`, Promise/`fetch`, external resize listener (`markForCheck()` fix), and RxJS `subscribe()` (`toSignal()` fix). |
| `src/app/migration-lab/migration-lab.spec.ts` | Tests asserting the zoneless semantics: broken cards' DOM stays stale after their callbacks run; fixed cards update. Real timers, no `fakeAsync()`. |
| `src/app/tasks/task-store.spec.ts` | Zoneless tests: no `fakeAsync()`, effects flushed with `TestBed.tick()`. |
| `BENCHMARKS.md` | Measured production bundle sizes with and without Zone.js. |

## Migrating an existing app, in short

1. **Audit async callbacks first.** Timers, promises, WebSocket handlers and
   third-party callbacks that mutate plain properties are what breaks. Move the
   values they touch into signals (or call `ChangeDetectorRef.markForCheck()`).
2. **Make components OnPush** and prefer signal inputs/outputs, so updates are
   fine-grained instead of tree-wide.
3. **Flip the switch:** remove `zone.js` from the polyfills in `angular.json`,
   uninstall the package, and add `provideZonelessChangeDetection()` if your
   Angular version does not default to it (zoneless is the default since v21;
   the provider exists since v20.2).
4. **Fix the tests:** `fakeAsync()`/`tick()` depend on Zone.js. Await
   `fixture.whenStable()` and use `TestBed.tick()` to flush effects instead.
5. **Check your libraries.** Anything that injects `NgZone` or relies on
   `NgZone.onMicrotaskEmpty` needs a second look.

## License

MIT — use it however you like.
