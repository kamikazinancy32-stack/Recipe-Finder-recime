import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { CategoryFilter } from '../../models/recipe.model';
import { COOK_TIME_MIN, COOK_TIME_STEP, RecipeStore } from '../../services/recipe-store';
import { formatCookTime } from '../../utils/format-cook-time';
import { Icon } from '../icon/icon';

/** Search box, cooking-time slider, category chips and "clear filters" for the recipe list. */
@Component({
  selector: 'app-recipe-filters',
  imports: [Icon],
  templateUrl: './recipe-filters.html',
  styleUrl: './recipe-filters.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeFilters {
  protected readonly store = inject(RecipeStore);

  protected readonly minCookTime = COOK_TIME_MIN;
  protected readonly cookTimeStep = COOK_TIME_STEP;

  /** True when the slider is at its maximum, meaning "no time limit". */
  protected readonly isAnyDuration = computed(() => this.store.maxCookTime() >= this.store.cookTimeLimit());

  /** Human-readable slider value, also used as the slider's aria-valuetext. */
  protected readonly cookTimeLabel = computed(() =>
    this.isAnyDuration() ? 'Any duration' : `Up to ${formatCookTime(this.store.maxCookTime())}`,
  );

  /** Filled portion of the slider track, as a percentage for the CSS gradient. */
  protected readonly sliderFill = computed(() => {
    const range = this.store.cookTimeLimit() - COOK_TIME_MIN;
    return range > 0 ? ((this.store.maxCookTime() - COOK_TIME_MIN) / range) * 100 : 100;
  });

  protected onSearchInput(event: Event): void {
    this.store.setSearchQuery((event.target as HTMLInputElement).value);
  }

  protected onCookTimeInput(event: Event): void {
    this.store.setMaxCookTime((event.target as HTMLInputElement).valueAsNumber);
  }

  protected selectCategory(category: CategoryFilter): void {
    this.store.setCategory(category);
  }
}
