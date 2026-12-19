import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { TaskPriority } from '../tasks/task.model';

export interface NewTask {
  title: string;
  priority: TaskPriority;
}

/**
 * Local form state in signals. The `(input)` and `(submit)` bindings are
 * template listeners, so Angular schedules change detection for them in
 * both zoneless and Zone.js mode. What changes without Zone.js is
 * everything that happens *outside* a template listener — timers,
 * promises, third-party callbacks — which is why the values they touch
 * need to be signals.
 */
@Component({
  selector: 'app-task-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form (submit)="submit($event)">
      <input
        type="text"
        placeholder="Add a migration task…"
        [value]="title()"
        (input)="title.set($any($event.target).value)"
        aria-label="Task title"
      />
      <select
        [value]="priority()"
        (change)="priority.set($any($event.target).value)"
        aria-label="Task priority"
      >
        <option value="low">Low</option>
        <option value="normal">Normal</option>
        <option value="high">High</option>
      </select>
      <button type="submit" [disabled]="!title().trim()">Add</button>
    </form>
  `,
  styles: `
    form {
      display: flex;
      gap: 0.5rem;
    }
    input[type='text'] {
      flex: 1;
      padding: 0.6rem 0.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 0.6rem;
      font: inherit;
    }
    select,
    button {
      padding: 0.6rem 0.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 0.6rem;
      font: inherit;
      background: #fff;
    }
    button {
      background: #2563eb;
      border-color: #2563eb;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
    }
    button:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  `,
})
export class TaskForm {
  readonly added = output<NewTask>();

  protected readonly title = signal('');
  protected readonly priority = signal<TaskPriority>('normal');

  protected submit(event: Event): void {
    event.preventDefault();
    const title = this.title().trim();
    if (!title) {
      return;
    }
    this.added.emit({ title, priority: this.priority() });
    this.title.set('');
  }
}
