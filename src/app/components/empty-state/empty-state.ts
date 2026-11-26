import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Friendly "nothing here" panel. Actions (buttons/links) are projected as content. */
@Component({
  selector: 'app-empty-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty">
      <div class="art" aria-hidden="true">
        <svg viewBox="0 0 120 120" fill="none">
          <circle class="bg" cx="60" cy="60" r="56" />
          <circle class="plate" cx="60" cy="64" r="30" stroke-width="2" />
          <circle class="rim" cx="60" cy="64" r="20" stroke-width="2" stroke-dasharray="4 5" />
          <path class="cutlery" d="M22 30v16a5 5 0 0 0 5 5v34M27 30v13M32 30v16a5 5 0 0 1-5 5" stroke-width="3" stroke-linecap="round" />
          <path class="cutlery" d="M98 30c-4 4-5 10-5 18h5v37" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          <circle class="lens" cx="78" cy="42" r="9" stroke-width="3" />
          <path class="lens-handle" d="m84.5 48.5 6 6" stroke-width="3" stroke-linecap="round" />
        </svg>
      </div>
      <h2>{{ heading() }}</h2>
      <p>{{ message() }}</p>
      <div class="actions">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: clamp(1.25rem, 6vw, 3.5rem) clamp(0.75rem, 4vw, 1.5rem);
      border: 1.5px dashed var(--line-strong);
      border-radius: var(--radius-lg);
      background: var(--surface);
      text-align: center;
      animation: rise-in 0.4s var(--ease) both;
    }
    /* Illustration colours come from theme tokens, so it adapts to dark mode. */
    .bg {
      fill: var(--primary-soft);
    }
    .plate,
    .lens {
      fill: var(--surface);
      stroke: var(--line-strong);
    }
    .rim {
      stroke: var(--line-strong);
    }
    .cutlery {
      stroke: var(--primary-ink);
    }
    .lens,
    .lens-handle {
      stroke: var(--sky);
    }
    .art svg {
      width: clamp(4rem, 30vw, 7rem);
      height: clamp(4rem, 30vw, 7rem);
    }
    h2 {
      margin-top: 1.5rem;
      font-size: clamp(1.15rem, 4vw, 1.6rem);
    }
    p {
      max-width: 26rem;
      margin-top: 0.6rem;
      color: var(--ink-muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.75rem;
      margin-top: 1.75rem;
    }
  `,
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
}
