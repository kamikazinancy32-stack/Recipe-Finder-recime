import { ViewportScroller } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HERO_IMAGE, RECIPES } from '../../data/recipes.data';
import { RecipeCategory } from '../../models/recipe.model';
import { MealPlanStore } from '../../services/meal-plan-store';
import { QUICK_COOK_TIME, RecipeStore } from '../../services/recipe-store';
import { Icon } from '../icon/icon';

/** Id of the results section the hero search scrolls to. */
const EXPLORE_ANCHOR = 'explore';

@Component({
  selector: 'app-hero',
  imports: [RouterLink, Icon],
  templateUrl: './hero.html',
  styleUrl: './hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hero {
  protected readonly store = inject(RecipeStore);
  protected readonly mealPlan = inject(MealPlanStore);
  private readonly scroller = inject(ViewportScroller);

  protected readonly heroImage = HERO_IMAGE;
  protected readonly accentImage = RECIPES.find((recipe) => recipe.category === 'Breakfast')?.image ?? '';
  protected readonly quickCookTime = QUICK_COOK_TIME;
  protected readonly featuredCategories: readonly RecipeCategory[] = ['Pasta', 'Soups', 'Breakfast', 'Desserts'];

  /** Image URLs that failed to load; their frames show a soft gradient instead. */
  protected readonly failedImages = signal<ReadonlySet<string>>(new Set());

  protected onSearchInput(event: Event): void {
    this.store.setSearchQuery((event.target as HTMLInputElement).value);
  }

  /** The query is already applied live while typing; submitting jumps to the results. */
  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.scroller.scrollToAnchor(EXPLORE_ANCHOR);
  }

  protected browseCategory(category: RecipeCategory): void {
    this.store.setCategory(category);
    this.scroller.scrollToAnchor(EXPLORE_ANCHOR);
  }

  protected markImageFailed(src: string): void {
    this.failedImages.update((failed) => new Set(failed).add(src));
  }
}
