import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      // The same provider the real app uses: no Zone.js in tests either.
      // That means no fakeAsync()/tick() — tests await stability instead.
      providers: [provideZonelessChangeDetection()],
    }).compileComponents();
  });

  it('renders the dashboard heading', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Zoneless migration board');
  });

  it('renders the seeded tasks and the migration lab', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('app-task-item').length).toBeGreaterThan(0);
    expect(compiled.querySelector('app-legacy-clock')).toBeTruthy();
    expect(compiled.querySelector('app-signal-clock')).toBeTruthy();
  });
});
