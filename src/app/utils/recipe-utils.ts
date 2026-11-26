import { CategoryFilter, CategoryOption, Recipe, RecipeCategory, SortOption } from '../models/recipe.model';

/** Step used by the cooking-time slider (minutes). */
export const COOK_TIME_STEP = 5;

/** Lowest value the cooking-time slider allows (minutes). */
export const COOK_TIME_MIN = 10;

/** Recipes at or under this many minutes count as "quick". */
export const QUICK_COOK_TIME = 30;

/** Rounds the longest recipe time up to the slider step, so every recipe is reachable. */
export function cookTimeCeiling(recipes: readonly Recipe[]): number {
  const longest = Math.max(0, ...recipes.map((recipe) => recipe.cookTime));
  return Math.ceil(longest / COOK_TIME_STEP) * COOK_TIME_STEP;
}

/** Case-insensitive match against the recipe name or any ingredient. `query` must be lower-case. */
export function matchesQuery(recipe: Recipe, query: string): boolean {
  return (
    query === '' ||
    recipe.name.toLowerCase().includes(query) ||
    recipe.ingredients.some((ingredient) => ingredient.toLowerCase().includes(query))
  );
}

/** Returns a new, sorted array (never mutates the input). */
export function sortRecipes(recipes: readonly Recipe[], sortBy: SortOption): readonly Recipe[] {
  const copy = [...recipes];
  switch (sortBy) {
    case 'time-asc':
      return copy.sort((a, b) => a.cookTime - b.cookTime || a.name.localeCompare(b.name));
    case 'time-desc':
      return copy.sort((a, b) => b.cookTime - a.cookTime || a.name.localeCompare(b.name));
    case 'name':
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    default:
      return copy;
  }
}

/** For recipes matched by an ingredient (not their name): the first ingredient that matched. */
export function findMatchedIngredients(recipes: readonly Recipe[], query: string): ReadonlyMap<number, string> {
  const matches = new Map<number, string>();
  if (query === '') {
    return matches;
  }
  for (const recipe of recipes) {
    if (!recipe.name.toLowerCase().includes(query)) {
      const ingredient = recipe.ingredients.find((item) => item.toLowerCase().includes(query));
      if (ingredient) {
        matches.set(recipe.id, ingredient);
      }
    }
  }
  return matches;
}

/** "All" first, then each category with its number of recipes. */
export function buildCategoryOptions(recipes: readonly Recipe[]): readonly CategoryOption[] {
  const counts = new Map<RecipeCategory, number>();
  for (const recipe of recipes) {
    counts.set(recipe.category, (counts.get(recipe.category) ?? 0) + 1);
  }
  const options: CategoryOption[] = [{ value: 'All' as CategoryFilter, count: recipes.length }];
  for (const [value, count] of counts) {
    options.push({ value, count });
  }
  return options;
}
