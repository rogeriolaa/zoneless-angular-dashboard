import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TaskStore } from './task-store';

describe('TaskStore', () => {
  let store: TaskStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
    store = TestBed.inject(TaskStore);
  });

  it('starts with the seed tasks and consistent stats', () => {
    const stats = store.stats();
    expect(stats.total).toBe(store.tasks().length);
    expect(stats.open + stats.done).toBe(stats.total);
    expect(stats.completionRate).toBeGreaterThanOrEqual(0);
    expect(stats.completionRate).toBeLessThanOrEqual(100);
  });

  it('adds a task at the top and updates the computed stats', () => {
    const before = store.stats().total;
    store.addTask('  Write the Medium article  ', 'high');
    expect(store.stats().total).toBe(before + 1);
    expect(store.tasks()[0].title).toBe('Write the Medium article');
    expect(store.tasks()[0].done).toBe(false);
  });

  it('ignores blank titles', () => {
    const before = store.stats().total;
    store.addTask('   ', 'low');
    expect(store.stats().total).toBe(before);
  });

  it('toggles and removes tasks immutably', () => {
    const original = store.tasks();
    const target = original[0];

    store.toggleTask(target.id);
    expect(store.tasks()).not.toBe(original);
    expect(store.tasks().find((t) => t.id === target.id)?.done).toBe(!target.done);

    store.removeTask(target.id);
    expect(store.tasks().some((t) => t.id === target.id)).toBe(false);
  });

  it('filters visible tasks', () => {
    store.setFilter('done');
    expect(store.visibleTasks().every((t) => t.done)).toBe(true);

    store.setFilter('open');
    expect(store.visibleTasks().every((t) => !t.done)).toBe(true);

    store.setFilter('all');
    expect(store.visibleTasks().length).toBe(store.tasks().length);
  });

  it('clears done tasks', () => {
    store.clearDone();
    expect(store.stats().done).toBe(0);
    expect(store.visibleTasks().every((t) => !t.done)).toBe(true);
  });

  it('persists tasks to localStorage via effect', async () => {
    store.addTask('Persist me', 'normal');
    // Effects run when the application becomes stable; in zoneless tests
    // that is what fixture.whenStable()/TestBed.tick() wait for.
    TestBed.tick();
    const raw = localStorage.getItem('zoneless-dashboard.tasks.v1');
    expect(raw).toContain('Persist me');
  });
});
