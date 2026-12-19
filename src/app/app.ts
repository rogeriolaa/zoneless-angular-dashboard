import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MigrationLab } from './migration-lab/migration-lab';
import { StatCard } from './stat-card/stat-card';
import { TaskForm, NewTask } from './task-form/task-form';
import { TaskItem } from './task-item/task-item';
import { TaskStore } from './tasks/task-store';
import { TaskFilter } from './tasks/task.model';

@Component({
  selector: 'app-root',
  imports: [MigrationLab, StatCard, TaskForm, TaskItem],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly store = inject(TaskStore);

  protected readonly filters: { value: TaskFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'open', label: 'Open' },
    { value: 'done', label: 'Done' },
  ];

  protected addTask(task: NewTask): void {
    this.store.addTask(task.title, task.priority);
  }
}
