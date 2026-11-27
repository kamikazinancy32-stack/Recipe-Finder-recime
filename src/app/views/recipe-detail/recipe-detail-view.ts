import { ChangeDetectionStrategy, Component, input, linkedSignal, output } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Icon } from '../../components/icon/icon';
import { Recipe } from '../../models/recipe.model';

/** Full recipe page. Presentational: the selected recipe comes in, "back" goes out. */
@Component({
  selector: 'app-recipe-detail-view',
  imports: [Icon, EmptyState],
  templateUrl: './recipe-detail-view.html',
  styleUrl: './recipe-detail-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeDetailView {
  readonly recipe = input<Recipe | undefined>(undefined);
  readonly back = output<void>();

  // linkedSignal = writable local state that resets itself whenever the recipe input changes.
  protected readonly imageFailed = linkedSignal({ source: this.recipe, computation: () => false });
}
