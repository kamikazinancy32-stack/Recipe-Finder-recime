import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output, signal } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Icon } from '../../components/icon/icon';
import { DAY_NAMES, MEAL_SLOTS, MealSlot, PlanEntry, WEEK_DAYS, WeekDay } from '../../models/planner.model';
import { Recipe } from '../../models/recipe.model';
import { formatCookTime } from '../../utils/format-cook-time';

/** Today's weekday as a plan key (Mon–Sun). */
function today(): WeekDay {
  return WEEK_DAYS[(new Date().getDay() + 6) % 7];
}

/** Suggests a slot that suits the recipe, e.g. pancakes → Breakfast. */
function suggestedSlot(category: string | undefined): MealSlot {
  if (category === 'Breakfast') return 'Breakfast';
  if (category === 'Salads' || category === 'Soups') return 'Lunch';
  return 'Dinner';
}

/** Full recipe screen. Presentational: the selected recipe comes in, user actions go out. */
@Component({
  selector: 'app-recipe-detail-view',
  imports: [Icon, EmptyState],
  templateUrl: './recipe-detail-view.html',
  styleUrl: './recipe-detail-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeDetailView {
  readonly recipe = input<Recipe | undefined>(undefined);
  readonly isFavorite = input(false);
  readonly onGroceryList = input(false);

  readonly back = output<void>();
  readonly favoriteToggled = output<number>();
  readonly groceryToggled = output<number>();
  readonly planned = output<PlanEntry>();
  readonly viewPlan = output<void>();

  protected readonly cookTimeLabel = computed(() => formatCookTime(this.recipe()?.cookTime ?? 0));

  // linkedSignal = writable local state that resets itself whenever the recipe input changes.
  protected readonly imageFailed = linkedSignal({ source: this.recipe, computation: () => false });
  /** Ingredients ticked off while cooking. */
  protected readonly checkedIngredients = linkedSignal<Recipe | undefined, ReadonlySet<string>>({
    source: this.recipe,
    computation: () => new Set(),
  });
  /** Defaults to a slot that suits the recipe, but the user can change it. */
  protected readonly planSlot = linkedSignal<MealSlot>(() => suggestedSlot(this.recipe()?.category));
  protected readonly planMessage = linkedSignal({ source: this.recipe, computation: () => '' });
  protected readonly planDay = signal<WeekDay>(today());

  protected readonly days = WEEK_DAYS;
  protected readonly dayNames = DAY_NAMES;
  protected readonly slots = MEAL_SLOTS;

  protected readonly ingredientProgress = computed(
    () => `${this.checkedIngredients().size} of ${this.recipe()?.ingredients.length ?? 0} ready`,
  );

  protected toggleIngredient(ingredient: string): void {
    this.checkedIngredients.update((current) => {
      const next = new Set(current);
      if (next.has(ingredient)) {
        next.delete(ingredient);
      } else {
        next.add(ingredient);
      }
      return next;
    });
  }

  protected onDayChange(event: Event): void {
    this.planDay.set((event.target as HTMLSelectElement).value as WeekDay);
  }

  protected onSlotChange(event: Event): void {
    this.planSlot.set((event.target as HTMLSelectElement).value as MealSlot);
  }

  protected addToPlan(event: Event, recipeId: number): void {
    event.preventDefault();
    this.planned.emit({ day: this.planDay(), slot: this.planSlot(), recipeId });
    this.planMessage.set(`Added to ${DAY_NAMES[this.planDay()]} ${this.planSlot().toLowerCase()}.`);
  }
}
