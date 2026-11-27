import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';

/** Decorative hero photo (not tied to a recipe). */
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1600&h=900&q=75';

/** Home-page hero: headline, intro and a large framed photo. Presentational. */
@Component({
  selector: 'app-hero',
  templateUrl: './hero.html',
  styleUrl: './hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hero {
  readonly totalCount = input(0);
  readonly start = output<void>();

  protected readonly heroImage = HERO_IMAGE;
  /** Set when the photo fails to load; the frame then shows a soft tint instead. */
  protected readonly imageFailed = signal(false);
}
