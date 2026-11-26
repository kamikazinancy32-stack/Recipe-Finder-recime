import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Recipe } from '../../models/recipe.model';
import { formatCookTime } from '../../utils/format-cook-time';
import { Icon } from '../icon/icon';

/**
 * Presentational card for a single recipe. It owns no app state: it receives data
 * through signal inputs and reports favourite clicks through an output.
 * The whole card opens the recipe view; the heart button sits above that button.
 */
@Component({
  selector: 'app-recipe-card',
  imports: [Icon],
  templateUrl: './recipe-card.html',
  styleUrl: './recipe-card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeCard {
  readonly recipe = input.required<Recipe>();
  readonly isFavorite = input(false);
  /** Ingredient that matched the search, when the recipe name itself did not. */
  readonly matchedIngredient = input<string | undefined>(undefined);

  readonly favoriteToggled = output<number>();
  /** Emits the recipe id when the card is activated (opens the recipe view). */
  readonly opened = output<number>();

  /** Set when the image URL fails, so the card swaps to an illustrated placeholder. */
  protected readonly imageFailed = signal(false);

  protected readonly showImage = computed(() => this.recipe().image.trim() !== '' && !this.imageFailed());
  protected readonly cookTimeLabel = computed(() => formatCookTime(this.recipe().cookTime));
  protected readonly favoriteLabel = computed(() =>
    this.isFavorite()
      ? `Remove ${this.recipe().name} from favorites`
      : `Save ${this.recipe().name} to favorites`,
  );

  protected toggleFavorite(): void {
    this.favoriteToggled.emit(this.recipe().id);
  }
}
