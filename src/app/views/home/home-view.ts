import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Hero } from '../../components/hero/hero';
import { Icon, IconName } from '../../components/icon/icon';

interface Feature {
  readonly icon: IconName;
  readonly title: string;
  readonly text: string;
}

const REAL_LIFE_IMAGE =
  'https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&h=900&q=75';

/** Home page: hero, "What you'll get", "Built for real life" and a call to action. */
@Component({
  selector: 'app-home-view',
  imports: [Hero, Icon],
  templateUrl: './home-view.html',
  styleUrl: './home-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeView {
  readonly totalCount = input(0);
  /** Emitted by every "Start exploring" / "Browse recipes" button. */
  readonly browse = output<void>();

  protected readonly realLifeImage = REAL_LIFE_IMAGE;
  protected readonly imageFailed = signal(false);

  protected readonly features: readonly Feature[] = [
    { icon: 'leaf', title: 'Whole-food recipes', text: 'Each dish uses everyday, unprocessed ingredients.' },
    { icon: 'bolt', title: 'Minimum fuss', text: 'All recipes are designed to make eating healthy quick and easy.' },
    {
      icon: 'search',
      title: 'Search in seconds',
      text: 'Filter by name or ingredient and jump straight to the recipe you need.',
    },
  ];
}
