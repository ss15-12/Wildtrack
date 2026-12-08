import { Component } from '@angular/core';

/** A highlighted note explaining that records are demonstrations, not verified observations */
@Component({
  selector: 'app-demo-notice',
  template: `
    <aside class="notice" role="note">
      <span class="notice__icon" aria-hidden="true">i</span>
      <div class="notice__body"><ng-content /></div>
    </aside>
  `,
  styles: `
    .notice {
      display: flex;
      gap: var(--space-3);
      align-items: flex-start;
      padding: var(--space-4) var(--space-6);
      border: 1px solid color-mix(in srgb, var(--color-warning) 40%, white);
      border-radius: var(--radius-md);
      background: color-mix(in srgb, var(--color-warning) 10%, white);
      font-size: var(--text-sm);
      color: var(--color-ink);
    }
    .notice__icon {
      flex: none;
      display: grid;
      place-items: center;
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 50%;
      background: var(--color-warning);
      color: #fff;
      font: italic 700 var(--text-sm) / 1 var(--font-display);
    }
    .notice__body {
      line-height: 1.5;
    }
  `,
})
export class DemoNotice {}