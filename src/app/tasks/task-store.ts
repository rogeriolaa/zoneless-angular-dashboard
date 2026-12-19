import { computed, effect, Injectable, signal } from '@angular/core';
import { Task, TaskFilter, TaskPriority, TaskStats } from './task.model';

const STORAGE_KEY = 'zoneless-dashboard.tasks.v1';

const SEED_TASKS: Task[] = [
  { id: 'seed-1', title: 'Audit every setInterval / setTimeout callback', priority: 'high', done: true, createdAt: 1 },
  { id: 'seed-2', title: 'Move component state into signals', priority: 'high', done: true, createdAt: 2 },
  { id: 'seed-3', title: 'Replace @Input()/@Output() with input()/output()', priority: 'normal', done: false, createdAt: 3 },
  { id: 'seed-4', title: 'Check third-party libraries for NgZone usage', priority: 'normal', done: false, createdAt: 4 },
  { id: 'seed-5', title: 'Fix tests that relied on fakeAsync', priority: 'low', done: false, createdAt: 5 },
];

/**
 * A tiny signal-based store.
 *
 * This is the pattern that makes zoneless change detection work well:
 * state lives in signals, derived state lives in `computed()`, and
 * side effects live in `effect()`. Nothing here depends on Zone.js
 * patching async APIs to notice that something changed.
 */
@Injectable({ providedIn: 'root' })
export class TaskStore {
  readonly #tasks = signal<Task[]>(this.#load());
  readonly tasks = this.#tasks.asReadonly();

  readonly filter = signal<TaskFilter>('all');

  readonly visibleTasks = computed<Task[]>(() => {
    const filter = this.filter();
    const tasks = this.#tasks();
    switch (filter) {
      case 'open':
        return tasks.filter((task) => !task.done);
      case 'done':
        return tasks.filter((task) => task.done);
      default:
        return tasks;
    }
  });

  readonly stats = computed<TaskStats>(() => {
    const tasks = this.#tasks();
    const done = tasks.filter((task) => task.done).length;
    return {
      total: tasks.length,
      open: tasks.length - done,
      done,
      completionRate: tasks.length === 0 ? 0 : Math.round((done / tasks.length) * 100),
    };
  });

  constructor() {
    // Persist on every change. With Zone.js this kind of effect often
    // hid inside a subscribe() callback; here the dependency is explicit:
    // the effect re-runs because it read the `tasks` signal.
    effect(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.#tasks()));
      } catch {
        // Storage may be unavailable (private mode, SSR, tests). The app
        // still works; it just does not persist.
      }
    });
  }

  addTask(title: string, priority: TaskPriority): void {
    const trimmed = title.trim();
    if (!trimmed) {
      return;
    }
    const task: Task = {
      id: crypto.randomUUID(),
      title: trimmed,
      priority,
      done: false,
      createdAt: Date.now(),
    };
    // Immutable update: a new array reference, so `computed()` and
    // OnPush components downstream see the change.
    this.#tasks.update((tasks) => [task, ...tasks]);
  }

  toggleTask(id: string): void {
    this.#tasks.update((tasks) =>
      tasks.map((task) => (task.id === id ? { ...task, done: !task.done } : task)),
    );
  }

  removeTask(id: string): void {
    this.#tasks.update((tasks) => tasks.filter((task) => task.id !== id));
  }

  clearDone(): void {
    this.#tasks.update((tasks) => tasks.filter((task) => !task.done));
  }

  setFilter(filter: TaskFilter): void {
    this.filter.set(filter);
  }

  #load(): Task[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed as Task[];
        }
      }
    } catch {
      // Fall through to the seed data.
    }
    return SEED_TASKS;
  }
}
