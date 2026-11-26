import { Injectable, computed, effect, signal, untracked } from '@angular/core';
import { RECIPES } from '../data/recipes.data';
import { CategoryFilter, CategoryOption, Recipe, RecipeCategory } from '../models/recipe.model';
import { isNumberArray, loadFromStorage, saveToStorage } from '../utils/storage';

/** Key used to persist favourite ids in localStorage. */
export const FAVORITES_STORAGE_KEY = 'recime:favorite-ids';

/** Step used by the cooking-time slider (minutes). */
export const COOK_TIME_STEP = 5;

/** Lowest value the cooking-time slider allows (minutes). */
export const COOK_TIME_MIN = 10;

/** Recipes at or under this many minutes count as "quick". */
export const QUICK_COOK_TIME = 30;

/** Rounds the longest recipe time up to the slider step, so every recipe is reachable. */
function cookTimeCeiling(recipes: readonly Recipe[]): number {
  const longest = Math.max(0, ...recipes.map((recipe) => recipe.cookTime));
  return Math.ceil(longest / COOK_TIME_STEP) * COOK_TIME_STEP;
}


/**
 * Single source of truth for the recipe finder.
 *
 * - Writable signals hold the raw state (recipes, filters, favourites).
 * - Computed signals derive everything else (filtered list, counts, favourites list).
 * - Effects perform side effects only (logging and persistence), never derived state.
 *
 * Writable signals stay private; components read them through read-only views
 * and change them only through the intent methods below.
 */
@Injectable({ providedIn: 'root' })
export class RecipeStore {
  // ───────────────────────── Writable signals (source state) ─────────────────────────

  /** The full recipe catalogue. */
  private readonly recipesState = signal<readonly Recipe[]>(RECIPES);

  /** Raw text the user typed into a search box. */
  private readonly searchQueryState = signal('');

  /** Upper bound (minutes) for the cooking-time filter. Starts at "no limit" (the ceiling). */
  private readonly maxCookTimeState = signal(cookTimeCeiling(RECIPES));

  /** Currently selected category chip. */
  private readonly selectedCategoryState = signal<CategoryFilter>('All');

  /** Ids of recipes the user has saved, in the order they were saved. */
  private readonly favoriteIdsState = signal<readonly number[]>(
    loadFromStorage(FAVORITES_STORAGE_KEY, [], isNumberArray),
  );

  // ───────────────────────── Read-only views for components ─────────────────────────

  readonly recipes = this.recipesState.asReadonly();
  readonly searchQuery = this.searchQueryState.asReadonly();
  readonly maxCookTime = this.maxCookTimeState.asReadonly();
  readonly selectedCategory = this.selectedCategoryState.asReadonly();
  readonly favoriteIds = this.favoriteIdsState.asReadonly();

  // ───────────────────────── Computed signals (derived state) ─────────────────────────

  /** Search text, trimmed and lower-cased once so matching is case-insensitive. */
  private readonly normalizedQuery = computed(() => this.searchQueryState().trim().toLowerCase());

  /** Slider maximum: the longest recipe, rounded up to the slider step. */
  readonly cookTimeLimit = computed(() => cookTimeCeiling(this.recipesState()));

  /** Recipes that match the search query, category and cooking-time filters. */
  readonly filteredRecipes = computed(() => {
    const query = this.normalizedQuery();
    const maxCookTime = this.maxCookTimeState();
    const category = this.selectedCategoryState();

    return this.recipesState().filter(
      (recipe) =>
        recipe.cookTime <= maxCookTime &&
        (category === 'All' || recipe.category === category) &&
        (query === '' ||
          recipe.name.toLowerCase().includes(query) ||
          recipe.ingredients.some((ingredient) => ingredient.toLowerCase().includes(query))),
    );
  });

  /** How many recipes are currently visible. */
  readonly filteredCount = computed(() => this.filteredRecipes().length);

  /** Size of the whole catalogue. */
  readonly totalCount = computed(() => this.recipesState().length);

  /** Average cooking time across the visible recipes (0 when none match). */
  readonly averageCookTime = computed(() => {
    const visible = this.filteredRecipes();
    if (visible.length === 0) {
      return 0;
    }
    const total = visible.reduce((sum, recipe) => sum + recipe.cookTime, 0);
    return Math.round(total / visible.length);
  });

  /**
   * For recipes matched by an ingredient (not by their name), the first ingredient that
   * matched. Lets each card explain why it appears in the results.
   */
  readonly matchedIngredients = computed(() => {
    const query = this.normalizedQuery();
    const matches = new Map<number, string>();
    if (query === '') {
      return matches;
    }
    for (const recipe of this.filteredRecipes()) {
      if (!recipe.name.toLowerCase().includes(query)) {
        const ingredient = recipe.ingredients.find((item) => item.toLowerCase().includes(query));
        if (ingredient) {
          matches.set(recipe.id, ingredient);
        }
      }
    }
    return matches;
  });

  /** True when any filter differs from its default value. */
  readonly hasActiveFilters = computed(
    () =>
      this.normalizedQuery() !== '' ||
      this.selectedCategoryState() !== 'All' ||
      this.maxCookTimeState() < this.cookTimeLimit(),
  );

  /** Category chips ("All" first), each with its recipe count in the full catalogue. */
  readonly categoryOptions = computed<readonly CategoryOption[]>(() => {
    const counts = new Map<RecipeCategory, number>();
    for (const recipe of this.recipesState()) {
      counts.set(recipe.category, (counts.get(recipe.category) ?? 0) + 1);
    }
    return [
      { value: 'All', count: this.recipesState().length },
      ...Array.from(counts, ([value, count]) => ({ value, count })),
    ];
  });

  /** Number of recipes ready in {@link QUICK_COOK_TIME} minutes or less. */
  readonly quickRecipeCount = computed(
    () => this.recipesState().filter((recipe) => recipe.cookTime <= QUICK_COOK_TIME).length,
  );

  /** Favourite ids as a Set, so "is this a favourite?" checks are O(1). */
  private readonly favoriteIdSet = computed(() => new Set(this.favoriteIdsState()));

  /** Recipes indexed by id, rebuilt only when the catalogue changes. */
  readonly recipesById = computed(
    () => new Map(this.recipesState().map((recipe) => [recipe.id, recipe] as const)),
  );

  /** Full recipe objects for every saved favourite, in the order they were saved. */
  readonly favoriteRecipes = computed(() => {
    const byId = this.recipesById();
    return this.favoriteIdsState()
      .map((id) => byId.get(id))
      .filter((recipe): recipe is Recipe => recipe !== undefined);
  });

  /** Number of saved favourites (shown in the navigation badge). */
  readonly favoriteCount = computed(() => this.favoriteRecipes().length);

  constructor() {
    // ───────────────────────── Effects (side effects only) ─────────────────────────

    // Re-runs only when the search query changes. The match count is read with
    // `untracked`, so a category or time change does not trigger this log.
    effect(() => {
      const query = this.searchQueryState();
      const matches = untracked(this.filteredCount);
      console.info(
        `[RecipeStore] Search query changed → "${query}" (${matches} matching ${matches === 1 ? 'recipe' : 'recipes'})`,
      );
    });

    // Re-runs only when the maximum cooking time changes.
    effect(() => {
      const maxCookTime = this.maxCookTimeState();
      const isUnlimited = maxCookTime >= untracked(this.cookTimeLimit);
      console.info(
        `[RecipeStore] Max cooking time changed → ${isUnlimited ? 'any duration' : `${maxCookTime} min`}`,
      );
    });

    // Saves favourites to localStorage whenever they change, so they survive a reload.
    effect(() => saveToStorage(FAVORITES_STORAGE_KEY, this.favoriteIdsState()));
  }

  // ───────────────────────── Intent methods (the only way to change state) ─────────────────────────

  /** Replaces the search query (`.set`). */
  setSearchQuery(query: string): void {
    this.searchQueryState.set(query);
  }

  /** Replaces the max cooking time, clamped to the valid slider range (`.set`). */
  setMaxCookTime(minutes: number): void {
    if (Number.isNaN(minutes)) {
      return;
    }
    const clamped = Math.min(Math.max(minutes, COOK_TIME_MIN), this.cookTimeLimit());
    this.maxCookTimeState.set(clamped);
  }

  /** Selects a category chip (`.set`). */
  setCategory(category: CategoryFilter): void {
    this.selectedCategoryState.set(category);
  }

  /** Adds or removes a favourite based on the previous value (`.update`, immutable). */
  toggleFavorite(recipeId: number): void {
    this.favoriteIdsState.update((ids) =>
      ids.includes(recipeId) ? ids.filter((id) => id !== recipeId) : [...ids, recipeId],
    );
  }

  /** Removes every favourite (`.set`). */
  clearFavorites(): void {
    this.favoriteIdsState.set([]);
  }

  /** Whether a recipe is saved. Reads a signal, so templates stay reactive. */
  isFavorite(recipeId: number): boolean {
    return this.favoriteIdSet().has(recipeId);
  }

  /** Looks up one recipe. Reads a computed signal, so callers stay reactive. */
  getRecipe(recipeId: number): Recipe | undefined {
    return this.recipesById().get(recipeId);
  }

  /** Resets search, category and cooking time to their defaults. */
  clearFilters(): void {
    this.searchQueryState.set('');
    this.selectedCategoryState.set('All');
    this.maxCookTimeState.set(this.cookTimeLimit());
  }
}
