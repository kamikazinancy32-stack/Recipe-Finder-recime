import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { GroceryGroup, GroceryItem } from '../models/planner.model';
import { Recipe } from '../models/recipe.model';
import { AISLE_ORDER, aisleFor } from '../utils/aisle';
import { isNumberArray, isStringArray, loadFromStorage, saveToStorage } from '../utils/storage';
import { MealPlanStore } from './meal-plan-store';
import { RecipeStore } from './recipe-store';

export const GROCERY_STORAGE_KEYS = {
  extraRecipes: 'recime:grocery-recipes',
  customItems: 'recime:grocery-custom',
  checked: 'recime:grocery-checked',
} as const;

export type GroceryGrouping = 'aisle' | 'recipe';

const normalize = (name: string): string => name.trim().toLowerCase();

/**
 * Grocery list built automatically from the meal plan plus any recipes or custom
 * items added by hand. Only the user's choices are stored; the list itself is computed.
 */
@Injectable({ providedIn: 'root' })
export class GroceryStore {
  private readonly recipeStore = inject(RecipeStore);
  private readonly mealPlan = inject(MealPlanStore);

  // ── Writable signals ──
  /** Recipes added straight from a recipe page (in addition to the meal plan). */
  private readonly extraRecipeIdsState = signal<readonly number[]>(
    loadFromStorage(GROCERY_STORAGE_KEYS.extraRecipes, [], isNumberArray),
  );
  /** Free-text items such as "paper towels". */
  private readonly customItemsState = signal<readonly string[]>(
    loadFromStorage(GROCERY_STORAGE_KEYS.customItems, [], isStringArray),
  );
  /** Keys of items ticked off while shopping. */
  private readonly checkedKeysState = signal<readonly string[]>(
    loadFromStorage(GROCERY_STORAGE_KEYS.checked, [], isStringArray),
  );
  /** How the list is grouped on screen. */
  readonly grouping = signal<GroceryGrouping>('aisle');

  // ── Computed signals ──
  /** Every recipe that contributes ingredients: planned recipes plus extras, without duplicates. */
  readonly sourceRecipes = computed<readonly Recipe[]>(() => {
    const byId = new Map(this.mealPlan.plannedRecipes().map((recipe) => [recipe.id, recipe]));
    for (const id of this.extraRecipeIdsState()) {
      const recipe = this.recipeStore.getRecipe(id);
      if (recipe) {
        byId.set(recipe.id, recipe);
      }
    }
    return [...byId.values()];
  });

  /** Merged list of items: shared ingredients appear once, listing every recipe that needs them. */
  readonly items = computed<readonly GroceryItem[]>(() => {
    const checked = new Set(this.checkedKeysState());
    const merged = new Map<string, { name: string; recipes: string[] }>();

    for (const recipe of this.sourceRecipes()) {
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

    const customItems: GroceryItem[] = this.customItemsState().map((name) => {
      const key = `custom:${normalize(name)}`;
      return { key, name, aisle: 'Other', recipes: [], custom: true, checked: checked.has(key) };
    });

    return [...recipeItems, ...customItems];
  });

  /** Items grouped by aisle or by recipe, depending on {@link grouping}. */
  readonly groups = computed<readonly GroceryGroup[]>(() => {
    const items = this.items();
    if (this.grouping() === 'aisle') {
      return AISLE_ORDER.map((aisle) => ({
        label: aisle,
        items: items
          .filter((item) => item.aisle === aisle)
          .sort((a, b) => a.name.localeCompare(b.name)),
      })).filter((group) => group.items.length > 0);
    }
    const byRecipe: GroceryGroup[] = this.sourceRecipes().map((recipe) => ({
      label: recipe.name,
      items: items.filter((item) => item.recipes.includes(recipe.name)),
    }));
    const custom = items.filter((item) => item.custom);
    return custom.length ? [...byRecipe, { label: 'My items', items: custom }] : byRecipe;
  });

  readonly totalCount = computed(() => this.items().length);
  readonly checkedCount = computed(() => this.items().filter((item) => item.checked).length);
  readonly remainingCount = computed(() => this.totalCount() - this.checkedCount());
  /** Shopping progress from 0 to 100. */
  readonly progress = computed(() =>
    this.totalCount() === 0 ? 0 : Math.round((this.checkedCount() / this.totalCount()) * 100),
  );

  constructor() {
    effect(() => saveToStorage(GROCERY_STORAGE_KEYS.extraRecipes, this.extraRecipeIdsState()));
    effect(() => saveToStorage(GROCERY_STORAGE_KEYS.customItems, this.customItemsState()));
    effect(() => saveToStorage(GROCERY_STORAGE_KEYS.checked, this.checkedKeysState()));
  }

  // ── Intent methods ──
  isOnList(recipeId: number): boolean {
    return this.sourceRecipes().some((recipe) => recipe.id === recipeId);
  }

  isExtraRecipe(recipeId: number): boolean {
    return this.extraRecipeIdsState().includes(recipeId);
  }

  addRecipe(recipeId: number): void {
    this.extraRecipeIdsState.update((ids) => (ids.includes(recipeId) ? ids : [...ids, recipeId]));
  }

  removeRecipe(recipeId: number): void {
    this.extraRecipeIdsState.update((ids) => ids.filter((id) => id !== recipeId));
  }

  /** Adds a custom item. Returns false for blank or duplicate names. */
  addCustomItem(name: string): boolean {
    const trimmed = name.trim();
    if (!trimmed || this.customItemsState().some((item) => normalize(item) === normalize(trimmed))) {
      return false;
    }
    this.customItemsState.update((items) => [...items, trimmed]);
    return true;
  }

  removeCustomItem(name: string): void {
    this.customItemsState.update((items) => items.filter((item) => item !== name));
    this.checkedKeysState.update((keys) => keys.filter((key) => key !== `custom:${normalize(name)}`));
  }

  toggleChecked(key: string): void {
    this.checkedKeysState.update((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );
  }

  uncheckAll(): void {
    this.checkedKeysState.set([]);
  }

  /** Removes extra recipes, custom items and ticks. Planned meals stay in the plan. */
  clear(): void {
    this.extraRecipeIdsState.set([]);
    this.customItemsState.set([]);
    this.checkedKeysState.set([]);
  }
}
