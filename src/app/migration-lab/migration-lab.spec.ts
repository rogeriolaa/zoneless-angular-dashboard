import { provideZonelessChangeDetection, Type } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  FixedResize,
  LegacyClock,
  LegacyPromise,
  LegacyResize,
  LegacyRxjsCounter,
  LegacyTimeout,
  SignalClock,
  SignalPromise,
  SignalRxjsCounter,
  SignalTimeout,
} from './migration-lab';

/**
 * These tests assert the actual zoneless semantics the lab demonstrates:
 * async callbacks that mutate plain properties do NOT update the DOM,
 * while signals / toSignal() / markForCheck() do. They use real timers
 * (no fakeAsync — that was a Zone.js feature), so each async case waits
 * just over a second.
 */

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

async function create<T>(component: Type<T>): Promise<ComponentFixture<T>> {
  const fixture = TestBed.createComponent(component);
  await fixture.whenStable();
  return fixture;
}

function text(fixture: ComponentFixture<unknown>): string {
  return (fixture.nativeElement as HTMLElement).textContent ?? '';
}

function clickButton(fixture: ComponentFixture<unknown>, label: string): void {
  const buttons = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
  );
  const button = buttons.find((b) => b.textContent?.includes(label));
  if (!button) {
    throw new Error(`Button "${label}" not found. Buttons: ${buttons.map((b) => b.textContent)}`);
  }
  button.click();
}

describe('Migration lab (zoneless semantics)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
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
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('setInterval: legacy clock freezes, signal clock ticks', async () => {
    const legacy = await create(LegacyClock);
    const signal = await create(SignalClock);
    const legacyBefore = text(legacy);
    const signalBefore = text(signal);

    await delay(1150);
    await legacy.whenStable();
    await signal.whenStable();

    expect(text(legacy)).toBe(legacyBefore);
    expect(text(signal)).not.toBe(signalBefore);

    // The click reveals the value that was changing all along.
    clickButton(legacy, 'Click me');
    await legacy.whenStable();
    expect(text(legacy)).not.toBe(legacyBefore);

    legacy.destroy();
    signal.destroy();
  });

  it('setTimeout and Promise: plain properties never reach the screen, signals do', async () => {
    const legacyTimeout = await create(LegacyTimeout);
    const signalTimeout = await create(SignalTimeout);
    const legacyPromise = await create(LegacyPromise);
    const signalPromise = await create(SignalPromise);

    clickButton(legacyTimeout, 'Start the 1s timer');
    clickButton(signalTimeout, 'Start the 1s timer');
    clickButton(legacyPromise, 'Fetch the quote');
    clickButton(signalPromise, 'Fetch the quote');
    await Promise.all([
      legacyTimeout.whenStable(),
      signalTimeout.whenStable(),
      legacyPromise.whenStable(),
      signalPromise.whenStable(),
    ]);

    // The clicks rendered the intermediate states.
    expect(text(legacyTimeout)).toContain('Waiting…');
    expect(text(legacyPromise)).toContain('Loading…');

    await delay(1150);
    await Promise.all([
      legacyTimeout.whenStable(),
      signalTimeout.whenStable(),
      legacyPromise.whenStable(),
      signalPromise.whenStable(),
    ]);

    // Broken: callbacks ran, values changed, DOM did not.
    expect(text(legacyTimeout)).toContain('Waiting…');
    expect(text(legacyTimeout)).not.toContain('Done!');
    expect(text(legacyPromise)).toContain('Loading…');
    expect(text(legacyPromise)).not.toContain('Loaded');

    // Fixed: signals scheduled the renders.
    expect(text(signalTimeout)).toContain('Done!');
    expect(text(signalPromise)).toContain('Loaded');
    expect(text(signalPromise)).toContain('Signals make updates explicit');

    // Forcing a render reveals the broken cards' latest values.
    clickButton(legacyTimeout, 'Force a render');
    clickButton(legacyPromise, 'Force a render');
    await Promise.all([legacyTimeout.whenStable(), legacyPromise.whenStable()]);
    expect(text(legacyTimeout)).toContain('Done!');
    expect(text(legacyPromise)).toContain('Loaded');

    legacyTimeout.destroy();
    signalTimeout.destroy();
    legacyPromise.destroy();
    signalPromise.destroy();
  });

  it('window resize: plain property stays stale, markForCheck() updates', async () => {
    const legacy = await create(LegacyResize);
    const fixed = await create(FixedResize);
    const originalWidth = window.innerWidth;
    expect(text(legacy)).toContain(`${originalWidth}px`);
    expect(text(fixed)).toContain(`${originalWidth}px`);

    const newWidth = originalWidth + 137;
    Object.defineProperty(window, 'innerWidth', {
      value: newWidth,
      configurable: true,
    });
    try {
      window.dispatchEvent(new Event('resize'));
      await Promise.all([legacy.whenStable(), fixed.whenStable()]);

      expect(text(legacy)).toContain(`${originalWidth}px`);
      expect(text(legacy)).not.toContain(`${newWidth}px`);
      expect(text(fixed)).toContain(`${newWidth}px`);

      clickButton(legacy, 'Force a render');
      await legacy.whenStable();
      expect(text(legacy)).toContain(`${newWidth}px`);
    } finally {
      Object.defineProperty(window, 'innerWidth', {
        value: originalWidth,
        configurable: true,
      });
      legacy.destroy();
      fixed.destroy();
    }
  });

  it('RxJS: subscribe() into a plain property freezes, toSignal() ticks', async () => {
    const legacy = await create(LegacyRxjsCounter);
    const signal = await create(SignalRxjsCounter);
    expect(text(legacy)).toContain('0');
    expect(text(signal)).toContain('0');

    await delay(1150);
    await Promise.all([legacy.whenStable(), signal.whenStable()]);

    // The stream emitted; only the toSignal() card shows it.
    const legacyValue = (legacy.nativeElement as HTMLElement)
      .querySelector('.case-value')
      ?.textContent?.trim();
    const signalValue = (signal.nativeElement as HTMLElement)
      .querySelector('.case-value')
      ?.textContent?.trim();
    expect(legacyValue).toBe('0');
    expect(Number(signalValue)).toBeGreaterThanOrEqual(1);

    clickButton(legacy, 'Force a render');
    await legacy.whenStable();
    const revealed = (legacy.nativeElement as HTMLElement)
      .querySelector('.case-value')
      ?.textContent?.trim();
    expect(Number(revealed)).toBeGreaterThanOrEqual(1);

    legacy.destroy();
    signal.destroy();
  });
});
