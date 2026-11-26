import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Hero } from '../../components/hero/hero';
import { Icon } from '../../components/icon/icon';
import { RecipeCard } from '../../components/recipe-card/recipe-card';
import { RecipeFilters } from '../../components/recipe-filters/recipe-filters';
import { RecipeStore } from '../../services/recipe-store';

/** Home page: hero, filters and the reactive recipe grid. */
@Component({
  selector: 'app-discover-page',
  imports: [Hero, RecipeFilters, RecipeCard, EmptyState, Icon],
  templateUrl: './discover-page.html',
  styleUrl: './discover-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscoverPage {
  protected readonly store = inject(RecipeStore);
}
