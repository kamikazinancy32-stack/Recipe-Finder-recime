import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Icon } from '../../components/icon/icon';
import { DAY_NAMES, MealSlot, WEEK_DAYS, WeekDay } from '../../models/planner.model';
import { Recipe, RecipeCategory } from '../../models/recipe.model';
import { MealPlanStore } from '../../services/meal-plan-store';
import { RecipeStore } from '../../services/recipe-store';
import { formatCookTime } from '../../utils/format-cook-time';

interface PickerTarget {
  readonly day: WeekDay;
  readonly slot: MealSlot;
}

/** Categories that suit each meal slot; they are listed first in the picker. */
const SLOT_CATEGORIES: Readonly<Record<MealSlot, readonly RecipeCategory[]>> = {
  Breakfast: ['Breakfast'],
  Lunch: ['Salads', 'Soups', 'Rice & Grains'],
  Dinner: ['Pasta', 'Chicken', 'Rice & Grains', 'Soups'],
};

@Component({
  selector: 'app-meal-plan-page',
  imports: [RouterLink, Icon],
  templateUrl: './meal-plan-page.html',
  styleUrl: './meal-plan-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MealPlanPage {
  protected readonly plan = inject(MealPlanStore);
  private readonly recipes = inject(RecipeStore);

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('picker');

  protected readonly dayNames = DAY_NAMES;
  protected readonly today: WeekDay = WEEK_DAYS[(new Date().getDay() + 6) % 7];
  protected readonly formatCookTime = formatCookTime;

  // ── Picker state ──
  protected readonly pickerTarget = signal<PickerTarget | null>(null);
  protected readonly pickerQuery = signal('');

  /** Picker results: filtered by the picker search, best matches for the slot first. */
  protected readonly pickerRecipes = computed<readonly Recipe[]>(() => {
    const target = this.pickerTarget();
    const query = this.pickerQuery().trim().toLowerCase();
    const preferred = target ? SLOT_CATEGORIES[target.slot] : [];
    return this.recipes
      .recipes()
      .filter(
        (recipe) =>
          query === '' ||
          recipe.name.toLowerCase().includes(query) ||
          recipe.ingredients.some((ingredient) => ingredient.includes(query)),
      )
      // `filter` returned a fresh array, so sorting it in place does not mutate state.
      .sort(
        (a, b) => Number(preferred.includes(b.category)) - Number(preferred.includes(a.category)),
      );
  });

  protected readonly pickerTitle = computed(() => {
    const target = this.pickerTarget();
    return target ? `${target.slot} · ${DAY_NAMES[target.day]}` : '';
  });

  protected readonly progress = computed(() =>
    Math.round((this.plan.plannedMealCount() / this.plan.totalSlots) * 100),
  );

  protected openPicker(day: WeekDay, slot: MealSlot): void {
    this.pickerTarget.set({ day, slot });
    this.pickerQuery.set('');
    // Opening a modal dialog is an imperative browser API with no declarative equivalent.
    this.dialog().nativeElement.showModal();
  }

  protected closePicker(): void {
    this.dialog().nativeElement.close();
  }

  /** Native dialog fired "close" (Esc, close button or after choosing). */
  protected onDialogClosed(): void {
    this.pickerTarget.set(null);
  }

  /** Clicking the dimmed backdrop (the dialog element itself) closes it. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.closePicker();
    }
  }

  protected choose(recipe: Recipe): void {
    const target = this.pickerTarget();
    if (target) {
      this.plan.assign(target.day, target.slot, recipe.id);
    }
    this.closePicker();
  }

  protected onPickerSearch(event: Event): void {
    this.pickerQuery.set((event.target as HTMLInputElement).value);
  }
}
