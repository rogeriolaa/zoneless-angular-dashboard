import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { interval, map } from 'rxjs';

/**
 * The migration lab: five async patterns that silently depended on
 * Zone.js, each shown twice — broken (plain property mutated from an
 * async callback) and fixed (signal, `toSignal()`, or `markForCheck()`).
 *
 * Why the broken ones freeze: without Zone.js, nothing patches timers,
 * promises, DOM listeners or RxJS schedulers, so those callbacks run
 * without scheduling change detection. The values change; the screen
 * does not. Clicking a button inside a broken card "reveals" the latest
 * value, because template listeners still schedule change detection.
 */

const CASE_STYLES = `
  .case-card {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    padding: 1rem 1.25rem;
    border-radius: 0.75rem;
    height: 100%;
    box-sizing: border-box;
  }
  .broken {
    border: 1px dashed #fca5a5;
    background: #fef2f2;
  }
  .fixed {
    border: 1px solid #86efac;
    background: #f0fdf4;
  }
  .case-label {
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .broken .case-label {
    color: #991b1b;
  }
  .fixed .case-label {
    color: #166534;
  }
  .case-value {
    font-size: 1.6rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    overflow-wrap: anywhere;
  }
  .case-note {
    font-size: 0.85rem;
    color: #475569;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-top: auto;
    padding-top: 0.5rem;
  }
  button {
    padding: 0.4rem 0.7rem;
    border-radius: 0.5rem;
    background: #fff;
    cursor: pointer;
    font: inherit;
    font-size: 0.85rem;
  }
  .broken button {
    border: 1px solid #fca5a5;
  }
  .fixed button {
    border: 1px solid #86efac;
  }
`;

/* ------------------------------------------------------------------ */
/* Case 1: setInterval mutating a plain property (the frozen clock)    */
/* ------------------------------------------------------------------ */

/**
 * The "before" picture, kept on purpose.
 *
 * This component mutates a plain property from a `setInterval` callback.
 * With Zone.js, the patched timer triggered change detection after every
 * tick, so the clock updated. Without Zone.js, nothing tells Angular the
 * value changed, and with OnPush the view is never re-checked: the clock
 * freezes at whatever time it first rendered. (Clicking the button
 * "fixes" it for one render, because template listeners still schedule
 * change detection.)
 */
@Component({
  selector: 'app-legacy-clock',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card broken">
      <span class="case-label">Broken — plain property + setInterval</span>
      <span class="case-value">{{ now | date: 'HH:mm:ss' }}</span>
      <div class="actions">
        <button type="button" (click)="noop()">Click me — I schedule change detection</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class LegacyClock {
  protected now = new Date();

  constructor() {
    const timer = setInterval(() => {
      // The bug, in one line: the value changes, but Angular is never told.
      this.now = new Date();
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected noop(): void {
    // Intentionally empty. The click itself is the point: a template
    // listener schedules change detection, so the frozen clock jumps
    // to the current time exactly once per click.
  }
}

/**
 * The "after" picture. Same timer, same interval — but the value lives
 * in a signal that the template reads, so every `set()` schedules
 * exactly the update that is needed. No Zone.js, no markForCheck().
 */
@Component({
  selector: 'app-signal-clock',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card fixed">
      <span class="case-label">Fixed — signal + setInterval</span>
      <span class="case-value">{{ time() }}</span>
      <span class="case-note">Updates every second, no clicks needed.</span>
    </div>
  `,
  styles: CASE_STYLES,
})
export class SignalClock {
  readonly #now = signal(new Date());

  protected readonly time = computed(() =>
    this.#now().toLocaleTimeString('en-GB', { hour12: false }),
  );

  constructor() {
    const timer = setInterval(() => this.#now.set(new Date()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}

/* ------------------------------------------------------------------ */
/* Case 2: setTimeout updating a plain property                         */
/* ------------------------------------------------------------------ */

/**
 * The classic "toast that never appears" / "spinner that never stops".
 * The click renders "Waiting…" (template listeners schedule change
 * detection), then the `setTimeout` callback changes the property one
 * second later — and nobody schedules a render, so the screen keeps
 * saying "Waiting…" forever.
 */
@Component({
  selector: 'app-legacy-timeout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card broken">
      <span class="case-label">Broken — plain property + setTimeout</span>
      <span class="case-value">{{ message }}</span>
      <div class="actions">
        <button type="button" (click)="start()">Start the 1s timer</button>
        <button type="button" (click)="noop()">Force a render</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class LegacyTimeout {
  protected message = 'Idle';

  protected start(): void {
    this.message = 'Waiting…';
    setTimeout(() => {
      // Runs on time. Just never reaches the screen on its own.
      this.message = 'Done!';
    }, 1000);
  }

  protected noop(): void {}
}

/** Same timer, but the message is a signal the template reads. */
@Component({
  selector: 'app-signal-timeout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card fixed">
      <span class="case-label">Fixed — signal + setTimeout</span>
      <span class="case-value">{{ message() }}</span>
      <div class="actions">
        <button type="button" (click)="start()">Start the 1s timer</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class SignalTimeout {
  protected readonly message = signal('Idle');

  protected start(): void {
    this.message.set('Waiting…');
    setTimeout(() => this.message.set('Done!'), 1000);
  }
}

/* ------------------------------------------------------------------ */
/* Case 3: Promise / fetch resolving into a plain property              */
/* ------------------------------------------------------------------ */

/**
 * Stands in for a `fetch()` call: a promise that resolves after a
 * network-like delay. The `.then()` callback is exactly the shape that
 * breaks — in a real app it would be `fetch(url).then(r => r.json())`
 * or an SDK promise assigning to a component property.
 */
function fetchQuote(): Promise<string> {
  return new Promise((resolve) => {
    setTimeout(() => resolve('“Signals make updates explicit.”'), 1000);
  });
}

/**
 * "Loading…" renders (the click did that), the promise resolves, the
 * properties change — and the screen stays on "Loading…". This is the
 * bug that looks like a hung request but is really a hung render.
 */
@Component({
  selector: 'app-legacy-promise',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card broken">
      <span class="case-label">Broken — plain property + Promise.then()</span>
      <span class="case-value">{{ status }}</span>
      @if (quote) {
        <span class="case-note">{{ quote }}</span>
      }
      <div class="actions">
        <button type="button" (click)="load()">Fetch the quote</button>
        <button type="button" (click)="noop()">Force a render</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class LegacyPromise {
  protected status = 'Idle';
  protected quote = '';

  protected load(): void {
    this.status = 'Loading…';
    void fetchQuote().then((quote) => {
      this.quote = quote;
      this.status = 'Loaded';
    });
  }

  protected noop(): void {}
}

/** Same promise; the result lands in signals, so the render follows. */
@Component({
  selector: 'app-signal-promise',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card fixed">
      <span class="case-label">Fixed — signal + Promise.then()</span>
      <span class="case-value">{{ status() }}</span>
      @if (quote()) {
        <span class="case-note">{{ quote() }}</span>
      }
      <div class="actions">
        <button type="button" (click)="load()">Fetch the quote</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class SignalPromise {
  protected readonly status = signal('Idle');
  protected readonly quote = signal('');

  protected load(): void {
    this.status.set('Loading…');
    void fetchQuote().then((quote) => {
      this.quote.set(quote);
      this.status.set('Loaded');
    });
  }
}

/* ------------------------------------------------------------------ */
/* Case 4: external callback (window resize) mutating a plain property */
/* ------------------------------------------------------------------ */

/**
 * Callbacks Angular never sees: `addEventListener` outside the
 * template, WebSocket `onmessage`, `ResizeObserver`, third-party SDKs.
 * Zone.js patched `addEventListener`, so this used to work. Now the
 * handler runs, the property changes, and the view is never re-checked.
 * Resize the browser window: this number stays where it started.
 */
@Component({
  selector: 'app-legacy-resize',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card broken">
      <span class="case-label">Broken — plain property + window resize listener</span>
      <span class="case-value">{{ width }}px</span>
      <span class="case-note">Resize the browser window. This number won't follow.</span>
      <div class="actions">
        <button type="button" (click)="noop()">Force a render</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class LegacyResize {
  protected width = window.innerWidth;

  constructor() {
    const onResize = (): void => {
      this.width = window.innerWidth;
    };
    window.addEventListener('resize', onResize);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', onResize));
  }

  protected noop(): void {}
}

/**
 * The other fix: keep the plain property, but explicitly tell Angular
 * the view needs checking. `markForCheck()` is the right tool when the
 * state lives outside signals — e.g. inside a third-party widget you
 * don't control.
 */
@Component({
  selector: 'app-fixed-resize',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card fixed">
      <span class="case-label">Fixed — plain property + markForCheck()</span>
      <span class="case-value">{{ width }}px</span>
      <span class="case-note">Same listener, plus one explicit notification.</span>
    </div>
  `,
  styles: CASE_STYLES,
})
export class FixedResize {
  protected width = window.innerWidth;

  constructor() {
    const cdr = inject(ChangeDetectorRef);
    const onResize = (): void => {
      this.width = window.innerWidth;
      cdr.markForCheck();
    };
    window.addEventListener('resize', onResize);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('resize', onResize));
  }
}

/* ------------------------------------------------------------------ */
/* Case 5: RxJS manual subscribe mutating a plain property             */
/* ------------------------------------------------------------------ */

/**
 * The most common legacy pattern of all: `subscribe()` with a side
 * effect on a plain property. RxJS's default scheduler is `setInterval`
 * under the hood, so this is the frozen clock wearing a stream costume.
 * The counter increments every second; the screen shows 0 forever.
 */
@Component({
  selector: 'app-legacy-rxjs-counter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card broken">
      <span class="case-label">Broken — subscribe() into a plain property</span>
      <span class="case-value">{{ count }}</span>
      <span class="case-note">interval(1000) is emitting. The view just never hears about it.</span>
      <div class="actions">
        <button type="button" (click)="noop()">Force a render</button>
      </div>
    </div>
  `,
  styles: CASE_STYLES,
})
export class LegacyRxjsCounter {
  protected count = 0;

  constructor() {
    interval(1000)
      .pipe(takeUntilDestroyed())
      .subscribe((value) => {
        this.count = value + 1;
      });
  }

  protected noop(): void {}
}

/**
 * `toSignal()` bridges the stream into the signal world: every emission
 * writes to a signal the template reads. (The `async` pipe in the
 * template achieves the same, since it marks the view for check.)
 */
@Component({
  selector: 'app-signal-rxjs-counter',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="case-card fixed">
      <span class="case-label">Fixed — toSignal(interval(1000))</span>
      <span class="case-value">{{ count() }}</span>
      <span class="case-note">Same stream, bridged into a signal.</span>
    </div>
  `,
  styles: CASE_STYLES,
})
export class SignalRxjsCounter {
  protected readonly count = toSignal(
    interval(1000).pipe(map((value) => value + 1)),
    { initialValue: 0 },
  );
}

/* ------------------------------------------------------------------ */
/* The lab itself                                                      */
/* ------------------------------------------------------------------ */

/** Side-by-side demos of everything that actually breaks. */
@Component({
  selector: 'app-migration-lab',
  imports: [
    LegacyClock,
    SignalClock,
    LegacyTimeout,
    SignalTimeout,
    LegacyPromise,
    SignalPromise,
    LegacyResize,
    FixedResize,
    LegacyRxjsCounter,
    SignalRxjsCounter,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section>
      <h2>The migration lab</h2>
      <p>
        Five async patterns that silently depended on Zone.js, each shown broken
        (left) and fixed (right). In every broken card the value really does
        change — Angular just never hears about it, because nothing patches the
        callback anymore. The “Force a render” buttons prove it: one click, and
        the latest value suddenly appears.
      </p>

      <article class="case">
        <h3>1. setInterval — the frozen clock</h3>
        <p>
          Zone.js patched <code>setInterval</code>, so mutating a plain property in
          the callback re-rendered the view. Without it, the clock freezes at first
          render. Writing to a signal schedules exactly the update that's needed.
        </p>
        <div class="pair">
          <app-legacy-clock />
          <app-signal-clock />
        </div>
      </article>

      <article class="case">
        <h3>2. setTimeout — the toast that never appears</h3>
        <p>
          The click renders “Waiting…” because template listeners still schedule
          change detection. One second later the timeout fires, the property
          changes, and the screen keeps saying “Waiting…”. Same fix: a signal.
        </p>
        <div class="pair">
          <app-legacy-timeout />
          <app-signal-timeout />
        </div>
      </article>

      <article class="case">
        <h3>3. Promise / fetch — the spinner that never stops</h3>
        <p>
          A <code>.then()</code> callback assigning to plain properties looks like a
          hung request: “Loading…” forever, even though the data arrived. Landing
          the result in signals makes the render follow the data.
        </p>
        <div class="pair">
          <app-legacy-promise />
          <app-signal-promise />
        </div>
      </article>

      <article class="case">
        <h3>4. External callbacks — window resize, WebSockets, SDKs</h3>
        <p>
          Callbacks Angular never sees: <code>addEventListener</code> outside the
          template, WebSocket <code>onmessage</code>, <code>ResizeObserver</code>,
          third-party widgets. Resize the browser window and watch only one number
          follow. When the state can't live in a signal,
          <code>ChangeDetectorRef.markForCheck()</code> is the explicit notification.
        </p>
        <div class="pair">
          <app-legacy-resize />
          <app-fixed-resize />
        </div>
      </article>

      <article class="case">
        <h3>5. RxJS subscribe() — the frozen counter</h3>
        <p>
          The most common legacy pattern: <code>subscribe()</code> with a side effect
          on a plain property. RxJS's default scheduler is timer-based, so this is
          the frozen clock in stream form. <code>toSignal()</code> (or the
          <code>async</code> pipe) bridges the stream into change detection.
        </p>
        <div class="pair">
          <app-legacy-rxjs-counter />
          <app-signal-rxjs-counter />
        </div>
      </article>
    </section>
  `,
  styles: `
    section {
      margin-top: 2.5rem;
    }
    .case {
      margin-top: 2rem;
    }
    .pair {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 1rem;
    }
    code {
      background: #f1f5f9;
      padding: 0.1rem 0.35rem;
      border-radius: 0.35rem;
    }
  `,
})
export class MigrationLab {}
