import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Icon } from '../../components/icon/icon';
import { RecipeCard } from '../../components/recipe-card/recipe-card';
import { RecipeStore } from '../../services/recipe-store';
import { formatCookTime } from '../../utils/format-cook-time';

/** Lists the recipes the user has saved. Removing one updates the list instantly. */
@Component({
  selector: 'app-favorites-page',
  imports: [RouterLink, RecipeCard, EmptyState, Icon],
  templateUrl: './favorites-page.html',
  styleUrl: './favorites-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FavoritesPage {
  protected readonly store = inject(RecipeStore);

  /** Combined cooking time of every saved recipe, formatted for display. */
  protected readonly totalCookTime = computed(() =>
    formatCookTime(this.store.favoriteRecipes().reduce((sum, recipe) => sum + recipe.cookTime, 0)),
  );
}
