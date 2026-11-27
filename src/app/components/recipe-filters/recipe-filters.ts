import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TimeLimit } from '../../models/recipe.model';
import { COOK_TIME_OPTIONS, PREP_TIME_OPTIONS } from '../../utils/recipe-utils';
import { Icon } from '../icon/icon';

/**
 * "Max Prep Time" and "Max Cook Time" dropdowns plus the search box.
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
  readonly maxPrepTime = input<TimeLimit>(null);
  readonly maxCookTime = input<TimeLimit>(null);
  readonly hasActiveFilters = input(false);

  readonly searchChange = output<string>();
  readonly maxPrepTimeChange = output<TimeLimit>();
  readonly maxCookTimeChange = output<TimeLimit>();
  readonly clearFilters = output<void>();

  protected readonly prepOptions = PREP_TIME_OPTIONS;
  protected readonly cookOptions = COOK_TIME_OPTIONS;

  protected onSearchInput(event: Event): void {
    this.searchChange.emit((event.target as HTMLInputElement).value);
  }

  protected onPrepChange(event: Event): void {
    this.maxPrepTimeChange.emit(toLimit((event.target as HTMLSelectElement).value));
  }

  protected onCookChange(event: Event): void {
    this.maxCookTimeChange.emit(toLimit((event.target as HTMLSelectElement).value));
  }
}

/** "" (the placeholder option) means no limit. */
function toLimit(value: string): TimeLimit {
  return value === '' ? null : Number(value);
}
