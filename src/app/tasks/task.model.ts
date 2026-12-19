export type TaskPriority = 'low' | 'normal' | 'high';

export type TaskFilter = 'all' | 'open' | 'done';

export interface Task {
  id: string;
  title: string;
  priority: TaskPriority;
  done: boolean;
  createdAt: number;
}

export interface TaskStats {
  total: number;
  open: number;
  done: number;
  /** 0-100, rounded. */
  completionRate: number;
}
