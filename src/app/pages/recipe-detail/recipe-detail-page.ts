import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { APP_NAME } from '../../app.constants';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Icon } from '../../components/icon/icon';
import { DAY_NAMES, MEAL_SLOTS, MealSlot, WEEK_DAYS, WeekDay } from '../../models/planner.model';
import { Recipe } from '../../models/recipe.model';
import { GroceryStore } from '../../services/grocery-store';
import { MealPlanStore } from '../../services/meal-plan-store';
import { RecipeStore } from '../../services/recipe-store';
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

@Component({
  selector: 'app-recipe-detail-page',
  imports: [RouterLink, Icon, EmptyState],
  templateUrl: './recipe-detail-page.html',
  styleUrl: './recipe-detail-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecipeDetailPage {
  protected readonly store = inject(RecipeStore);
  protected readonly mealPlan = inject(MealPlanStore);
  protected readonly groceries = inject(GroceryStore);
  private readonly title = inject(Title);

  /** Route parameter `:id`, bound by withComponentInputBinding(). */
  readonly id = input.required<string>();

  protected readonly recipe = computed(() => this.store.getRecipe(Number(this.id())));
  protected readonly cookTimeLabel = computed(() => formatCookTime(this.recipe()?.cookTime ?? 0));

  // ── Local UI state ──
  // linkedSignal = writable state that resets itself whenever the source recipe changes
  // (e.g. navigating from one recipe page straight to another reuses this component).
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

  protected readonly ingredientProgress = computed(() => {
    const total = this.recipe()?.ingredients.length ?? 0;
    return `${this.checkedIngredients().size} of ${total} ready`;
  });

  constructor() {
    // Side effect: keep the browser tab title in sync with the recipe being viewed.
    effect(() => {
      const recipe = this.recipe();
      this.title.setTitle(recipe ? `${recipe.name} · ${APP_NAME}` : `Recipe not found · ${APP_NAME}`);
    });
  }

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

  protected addToPlan(recipeId: number): void {
    this.mealPlan.assign(this.planDay(), this.planSlot(), recipeId);
    this.planMessage.set(`Added to ${DAY_NAMES[this.planDay()]} ${this.planSlot().toLowerCase()}.`);
  }

  protected toggleGrocery(recipeId: number): void {
    if (this.groceries.isExtraRecipe(recipeId)) {
      this.groceries.removeRecipe(recipeId);
    } else {
      this.groceries.addRecipe(recipeId);
    }
  }
}
