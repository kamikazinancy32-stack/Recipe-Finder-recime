import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { RecipeCategory } from '../../models/recipe.model';
import { QUICK_COOK_TIME } from '../../utils/recipe-utils';
import { Icon } from '../icon/icon';

/** Decorative hero photo (not tied to a recipe). */
const HERO_IMAGE =
  'https://images.unsplash.com/photo-1490645935967-10de6ba17061?auto=format&fit=crop&w=900&h=1000&q=75';

/** Welcome section with the main search box. Presentational: inputs in, outputs out. */
@Component({
  selector: 'app-hero',
  imports: [Icon],
  templateUrl: './hero.html',
  styleUrl: './hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hero {
  readonly searchQuery = input('');
  readonly totalCount = input(0);
  readonly quickRecipeCount = input(0);
  readonly plannedMealCount = input(0);
  readonly accentImage = input('');

  readonly searchChange = output<string>();
  readonly searchSubmit = output<void>();
  readonly categoryPick = output<RecipeCategory>();
  readonly planClick = output<void>();

  protected readonly heroImage = HERO_IMAGE;
  protected readonly quickCookTime = QUICK_COOK_TIME;
  protected readonly featuredCategories: readonly RecipeCategory[] = ['Pasta', 'Soups', 'Breakfast', 'Desserts'];

  /** Image URLs that failed to load; their frames show a soft gradient instead. */
  protected readonly failedImages = signal<ReadonlySet<string>>(new Set());

  protected onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  /** The query is already applied live while typing; submitting jumps to the results. */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.searchSubmit.emit();
  }

  protected markImageFailed(src: string): void {
    this.failedImages.update((failed) => new Set(failed).add(src));
  }
}
