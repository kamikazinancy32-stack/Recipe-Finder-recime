import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../../components/icon/icon';
import { DAY_NAMES, MealSlot, PlanEntry, WEEK_DAYS, WeekDay } from '../../models/planner.model';
import { Recipe, RecipeCategory } from '../../models/recipe.model';
import { formatCookTime } from '../../utils/format-cook-time';
import { PlannedDay } from '../../utils/planner-utils';
import { matchesQuery } from '../../utils/recipe-utils';

interface SlotRef {
  readonly day: WeekDay;
  readonly slot: MealSlot;
}

/** Categories that suit each meal slot; they are listed first in the picker. */
const SLOT_CATEGORIES: Readonly<Record<MealSlot, readonly RecipeCategory[]>> = {
  Breakfast: ['Breakfast'],
  Lunch: ['Salads', 'Soups', 'Rice & Grains'],
  Dinner: ['Pasta', 'Chicken', 'Rice & Grains', 'Soups'],
};

/** Weekly planner. The plan comes in as an input; changes go out as outputs. */
@Component({
  selector: 'app-meal-plan-view',
  imports: [Icon],
  templateUrl: './meal-plan-view.html',
  styleUrl: './meal-plan-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MealPlanView {
  readonly week = input.required<readonly PlannedDay[]>();
  readonly plannedMealCount = input(0);
  readonly totalSlots = input(21);
  readonly weeklyCookTime = input(0);
  readonly recipes = input<readonly Recipe[]>([]);

  readonly assign = output<PlanEntry>();
  readonly remove = output<SlotRef>();
  readonly clear = output<void>();
  readonly openRecipe = output<number>();
  readonly openGroceries = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('picker');

  protected readonly dayNames = DAY_NAMES;
  protected readonly today: WeekDay = WEEK_DAYS[(new Date().getDay() + 6) % 7];
  protected readonly formatCookTime = formatCookTime;

  // ── Local picker state ──
  protected readonly pickerTarget = signal<SlotRef | null>(null);
  protected readonly pickerQuery = signal('');

  /** Picker results: filtered by the picker search, best matches for the slot first. */
  protected readonly pickerRecipes = computed<readonly Recipe[]>(() => {
    const target = this.pickerTarget();
    const query = this.pickerQuery().trim().toLowerCase();
    const preferred = target ? SLOT_CATEGORIES[target.slot] : [];
    // `filter` returns a fresh array, so sorting it in place does not mutate the input.
    return this.recipes()
      .filter((recipe) => matchesQuery(recipe, query))
      .sort((a, b) => Number(preferred.includes(b.category)) - Number(preferred.includes(a.category)));
  });

  protected readonly pickerTitle = computed(() => {
    const target = this.pickerTarget();
    return target ? `${target.slot} · ${DAY_NAMES[target.day]}` : '';
  });

  protected readonly progress = computed(() => Math.round((this.plannedMealCount() / this.totalSlots()) * 100));

  protected openPicker(day: WeekDay, slot: MealSlot): void {
    this.pickerTarget.set({ day, slot });
    this.pickerQuery.set('');
    // Opening a modal dialog is an imperative browser API with no declarative equivalent.
    this.dialog().nativeElement.showModal();
  }

  protected closePicker(): void {
    this.dialog().nativeElement.close();
  }

  /** The native dialog fired "close" (Esc, close button or after choosing). */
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
      this.assign.emit({ ...target, recipeId: recipe.id });
    }
    this.closePicker();
  }

  protected onPickerSearch(event: Event): void {
    this.pickerQuery.set((event.target as HTMLInputElement).value);
  }
}
