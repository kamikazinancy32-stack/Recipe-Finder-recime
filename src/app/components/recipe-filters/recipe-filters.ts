import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { CategoryFilter, CategoryOption, SortOption } from '../../models/recipe.model';
import { formatCookTime } from '../../utils/format-cook-time';
import { COOK_TIME_MIN, COOK_TIME_STEP } from '../../utils/recipe-utils';
import { Icon } from '../icon/icon';

/**
 * Search box, cooking-time slider, sort menu, category chips and "Clear filters".
 * Presentational: it shows the values it is given and emits what the user changed.
 */
@Component({
  selector: 'app-recipe-filters',
  imports: [Icon],
  templateUrl: './recipe-filters.html',
  styleUrl: './recipe-filters.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeFilters {
  readonly searchQuery = input('');
  readonly maxCookTime = input.required<number>();
  readonly cookTimeLimit = input.required<number>();
  readonly selectedCategory = input<CategoryFilter>('All');
  readonly categoryOptions = input<readonly CategoryOption[]>([]);
  readonly sortBy = input<SortOption>('featured');
  readonly hasActiveFilters = input(false);

  readonly searchChange = output<string>();
  readonly maxCookTimeChange = output<number>();
  readonly categoryChange = output<CategoryFilter>();
  readonly sortChange = output<SortOption>();
  readonly clearFilters = output<void>();

  protected readonly minCookTime = COOK_TIME_MIN;
  protected readonly cookTimeStep = COOK_TIME_STEP;
  protected readonly sortOptions: ReadonlyArray<{ value: SortOption; label: string }> = [
    { value: 'featured', label: 'Featured' },
    { value: 'time-asc', label: 'Quickest first' },
    { value: 'time-desc', label: 'Longest first' },
    { value: 'name', label: 'Name (A–Z)' },
  ];

  /** True when the slider is at its maximum, meaning "no time limit". */
  protected readonly isAnyDuration = computed(() => this.maxCookTime() >= this.cookTimeLimit());

  /** Human-readable slider value, also used as the slider's aria-valuetext. */
  protected readonly cookTimeLabel = computed(() =>
    this.isAnyDuration() ? 'Any duration' : `Up to ${formatCookTime(this.maxCookTime())}`,
  );

  /** Filled portion of the slider track, as a percentage for the CSS gradient. */
  protected readonly sliderFill = computed(() => {
    const range = this.cookTimeLimit() - COOK_TIME_MIN;
    return range > 0 ? ((this.maxCookTime() - COOK_TIME_MIN) / range) * 100 : 100;
  });

  protected onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  protected onCookTimeInput(event: Event): void {
    this.maxCookTimeChange.emit((event.target as HTMLInputElement).valueAsNumber);
  }

  protected onSortChange(event: Event): void {
    this.sortChange.emit((event.target as HTMLSelectElement).value as SortOption);
  }
}
