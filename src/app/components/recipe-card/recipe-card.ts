import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Recipe } from '../../models/recipe.model';
import { Icon } from '../icon/icon';

/**
 * Presentational card for a single recipe: image, title, description, servings,
 * prep and cook time, and a "View Recipe" button that reports the recipe id.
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
  /** Ingredient that matched the search, when the recipe name itself did not. */
  readonly matchedIngredient = input<string | undefined>(undefined);

  /** Emits the recipe id when "View Recipe" is pressed. */
  readonly opened = output<number>();

  /** Set when the image URL fails, so the card swaps to an illustrated placeholder. */
  protected readonly imageFailed = signal(false);
  protected readonly showImage = computed(() => this.recipe().image.trim() !== '' && !this.imageFailed());
  protected readonly titleId = computed(() => `recipe-title-${this.recipe().id}`);
}
