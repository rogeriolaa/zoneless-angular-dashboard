import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Task } from '../tasks/task.model';

/**
 * A presentational component: data in via `input()`, events out via
 * `output()`. It owns no state, so there is nothing for change
 * detection to miss. The click handlers are template listeners, which
 * Angular always knows about — zoneless or not.
 */
@Component({
  selector: 'app-task-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <li class="task" [class.done]="task().done">
      <label>
        <input type="checkbox" [checked]="task().done" (change)="toggled.emit(task().id)" />
        <span class="title">{{ task().title }}</span>
      </label>
      <span class="priority" [attr.data-priority]="task().priority">{{ task().priority }}</span>
      <button type="button" class="remove" (click)="removed.emit(task().id)" aria-label="Remove task">
        ✕
      </button>
    </li>
  `,
  styles: `
    .task {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.65rem 0.9rem;
      border: 1px solid #e2e8f0;
      border-radius: 0.6rem;
      background: #fff;
    }
    .task label {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      flex: 1;
      cursor: pointer;
    }
    .task.done .title {
      text-decoration: line-through;
      color: #94a3b8;
    }
    .priority {
      font-size: 0.72rem;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      padding: 0.15rem 0.5rem;
      border-radius: 999px;
      background: #f1f5f9;
      color: #475569;
    }
    .priority[data-priority='high'] {
      background: #fee2e2;
      color: #991b1b;
    }
    .priority[data-priority='low'] {
      background: #dcfce7;
      color: #166534;
    }
    .remove {
      border: none;
      background: none;
      color: #94a3b8;
      cursor: pointer;
      font-size: 0.9rem;
    }
    .remove:hover {
      color: #dc2626;
    }
  `,
})
export class TaskItem {
  readonly task = input.required<Task>();
  readonly toggled = output<string>();
  readonly removed = output<string>();
}
