import {
  GroceryGroup,
  GroceryItem,
  MEAL_SLOTS,
  MealSlot,
  PlanEntry,
  WEEK_DAYS,
  WeekDay,
} from '../models/planner.model';
import { Recipe } from '../models/recipe.model';
import { AISLE_ORDER, aisleFor } from './aisle';

export type GroceryGrouping = 'aisle' | 'recipe';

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

export const TOTAL_MEAL_SLOTS = WEEK_DAYS.length * MEAL_SLOTS.length;

const normalize = (name: string): string => name.trim().toLowerCase();

/** Key used to remember whether a custom grocery item is checked. */
export const customItemKey = (name: string): string => `custom:${normalize(name)}`;

/** Turns flat plan entries into a 7-day × 3-slot grid with recipe objects resolved. */
export function buildWeek(
  entries: readonly PlanEntry[],
  recipesById: ReadonlyMap<number, Recipe>,
): readonly PlannedDay[] {
  return WEEK_DAYS.map((day) => {
    const meals = MEAL_SLOTS.map((slot) => {
      const entry = entries.find((item) => item.day === day && item.slot === slot);
      return { slot, recipe: entry ? recipesById.get(entry.recipeId) : undefined };
    });
    const planned = meals.filter((meal) => meal.recipe !== undefined);
    return {
      day,
      meals,
      mealCount: planned.length,
      totalCookTime: planned.reduce((sum, meal) => sum + (meal.recipe?.cookTime ?? 0), 0),
    };
  });
}

/** Merges ingredients across recipes (one line per ingredient) and appends custom items. */
export function buildGroceryItems(
  recipes: readonly Recipe[],
  customItems: readonly string[],
  checkedKeys: readonly string[],
): readonly GroceryItem[] {
  const checked = new Set(checkedKeys);
  const merged = new Map<string, { name: string; recipes: string[] }>();

  for (const recipe of recipes) {
    for (const ingredient of recipe.ingredients) {
      const key = normalize(ingredient);
      const existing = merged.get(key);
      if (existing) {
        existing.recipes.push(recipe.name);
      } else {
        merged.set(key, { name: ingredient, recipes: [recipe.name] });
      }
    }
  }

  const recipeItems: GroceryItem[] = [...merged].map(([key, item]) => ({
    key,
    name: item.name,
    aisle: aisleFor(item.name),
    recipes: item.recipes,
    custom: false,
    checked: checked.has(key),
  }));

  const custom: GroceryItem[] = customItems.map((name) => {
    const key = customItemKey(name);
    return { key, name, aisle: 'Other', recipes: [], custom: true, checked: checked.has(key) };
  });

  return [...recipeItems, ...custom];
}

/** Groups grocery items by supermarket aisle or by the recipe that needs them. */
export function groupGroceryItems(
  items: readonly GroceryItem[],
  recipes: readonly Recipe[],
  grouping: GroceryGrouping,
): readonly GroceryGroup[] {
  if (grouping === 'aisle') {
    return AISLE_ORDER.map((aisle) => ({
      label: aisle,
      items: items.filter((item) => item.aisle === aisle).sort((a, b) => a.name.localeCompare(b.name)),
    })).filter((group) => group.items.length > 0);
  }
  const byRecipe: GroceryGroup[] = recipes.map((recipe) => ({
    label: recipe.name,
    items: items.filter((item) => item.recipes.includes(recipe.name)),
  }));
  const custom = items.filter((item) => item.custom);
  return custom.length ? [...byRecipe, { label: 'My items', items: custom }] : byRecipe;
}

export function isPlanEntryArray(value: unknown): value is PlanEntry[] {
  return (
    Array.isArray(value) &&
    value.every(
      (item: Partial<PlanEntry> | null) =>
        item !== null &&
        typeof item === 'object' &&
        WEEK_DAYS.includes(item.day as WeekDay) &&
        MEAL_SLOTS.includes(item.slot as MealSlot) &&
        typeof item.recipeId === 'number',
    )
  );
}

export const sameSlot = (a: Pick<PlanEntry, 'day' | 'slot'>, b: Pick<PlanEntry, 'day' | 'slot'>): boolean =>
  a.day === b.day && a.slot === b.slot;

export { normalize as normalizeItemName };
