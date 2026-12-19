import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Signal inputs (`input()`) instead of the `@Input()` decorator.
 * Because the input is a signal, templates and `computed()` values that
 * read it are notified when the parent passes a new value — no Zone.js
 * required. `OnPush` is the default strategy since Angular 22; it is
 * written out here so the intent survives a copy-paste into older apps.
 */
@Component({
  selector: 'app-stat-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <span class="label">{{ label() }}</span>
      <span class="value">{{ value() }}</span>
      @if (hint()) {
        <span class="hint">{{ hint() }}</span>
      }
    </div>
  `,
  styles: `
    .card {
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      padding: 1rem 1.25rem;
      border: 1px solid #e2e8f0;
      border-radius: 0.75rem;
      background: #fff;
    }
    .label {
      font-size: 0.8rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
    }
    .value {
      font-size: 1.9rem;
      font-weight: 700;
      line-height: 1.1;
    }
    .hint {
      font-size: 0.85rem;
      color: #64748b;
    }
  `,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<string | number>();
  readonly hint = input<string>('');
}
