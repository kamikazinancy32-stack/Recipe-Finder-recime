import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { MEAL_SLOTS, MealSlot, PlanEntry, WEEK_DAYS, WeekDay } from '../models/planner.model';
import { Recipe } from '../models/recipe.model';
import { loadFromStorage, saveToStorage } from '../utils/storage';
import { RecipeStore } from './recipe-store';

export const MEAL_PLAN_STORAGE_KEY = 'recime:meal-plan';

export interface PlannedMeal {
  readonly slot: MealSlot;
  readonly recipe: Recipe | undefined;
}

export interface PlannedDay {
  readonly day: WeekDay;
  readonly meals: readonly PlannedMeal[];
  readonly totalCookTime: number;
  readonly mealCount: number;
}

const isPlanEntryArray = (value: unknown): value is PlanEntry[] =>
  Array.isArray(value) &&
  value.every((item: Partial<PlanEntry> | null) =>
    item !== null &&
    typeof item === 'object' &&
    WEEK_DAYS.includes(item.day as WeekDay) &&
    MEAL_SLOTS.includes(item.slot as MealSlot) &&
    typeof item.recipeId === 'number',
  );

/** Weekly meal plan: one recipe per day and meal slot. */
@Injectable({ providedIn: 'root' })
export class MealPlanStore {
  private readonly recipeStore = inject(RecipeStore);

  /** Every filled slot in the week. */
  private readonly entriesState = signal<readonly PlanEntry[]>(
    loadFromStorage(MEAL_PLAN_STORAGE_KEY, [], isPlanEntryArray),
  );

  readonly entries = this.entriesState.asReadonly();

  /** The full week as a grid of days × slots, with recipe objects resolved. */
  readonly week = computed<readonly PlannedDay[]>(() => {
    const entries = this.entriesState();
    return WEEK_DAYS.map((day) => {
      const meals = MEAL_SLOTS.map((slot) => {
        const entry = entries.find((item) => item.day === day && item.slot === slot);
        return { slot, recipe: entry ? this.recipeStore.getRecipe(entry.recipeId) : undefined };
      });
      const planned = meals.filter((meal) => meal.recipe !== undefined);
      return {
        day,
        meals,
        mealCount: planned.length,
        totalCookTime: planned.reduce((sum, meal) => sum + (meal.recipe?.cookTime ?? 0), 0),
      };
    });
  });

  /** Number of filled slots across the week. */
  readonly plannedMealCount = computed(() => this.entriesState().length);

  /** Number of slots available in the week. */
  readonly totalSlots = WEEK_DAYS.length * MEAL_SLOTS.length;

  /** Distinct recipes used in the plan (feeds the grocery list). */
  readonly plannedRecipes = computed(() => {
    const ids = new Set(this.entriesState().map((entry) => entry.recipeId));
    return [...ids]
      .map((id) => this.recipeStore.getRecipe(id))
      .filter((recipe): recipe is Recipe => recipe !== undefined);
  });

  /** Total minutes of cooking planned for the week. */
  readonly weeklyCookTime = computed(() =>
    this.week().reduce((sum, day) => sum + day.totalCookTime, 0),
  );

  constructor() {
    effect(() => saveToStorage(MEAL_PLAN_STORAGE_KEY, this.entriesState()));
  }

  /** Puts a recipe in a slot, replacing whatever was there (immutable `.update`). */
  assign(day: WeekDay, slot: MealSlot, recipeId: number): void {
    this.entriesState.update((entries) => [
      ...entries.filter((entry) => !(entry.day === day && entry.slot === slot)),
      { day, slot, recipeId },
    ]);
  }

  /** Empties one slot. */
  remove(day: WeekDay, slot: MealSlot): void {
    this.entriesState.update((entries) =>
      entries.filter((entry) => !(entry.day === day && entry.slot === slot)),
    );
  }

  /** Whether a recipe appears anywhere in the plan. */
  isPlanned(recipeId: number): boolean {
    return this.entriesState().some((entry) => entry.recipeId === recipeId);
  }

  clear(): void {
    this.entriesState.set([]);
  }
}
