import { Recipe, TimeLimit } from '../models/recipe.model';

/** Choices in the "Max Prep Time" dropdown (minutes). */
export const PREP_TIME_OPTIONS: readonly number[] = [5, 10, 15, 20, 30];

/** Choices in the "Max Cook Time" dropdown (minutes). */
export const COOK_TIME_OPTIONS: readonly number[] = [15, 20, 30, 45, 60];

/** Case-insensitive match against the recipe name or any ingredient. `query` must be lower-case. */
export function matchesQuery(recipe: Recipe, query: string): boolean {
  return (
    query === '' ||
    recipe.name.toLowerCase().includes(query) ||
    recipe.ingredients.some((ingredient) => ingredient.toLowerCase().includes(query))
  );
}

/** True when `minutes` fits under the limit (`null` means no limit). */
export function withinLimit(minutes: number, limit: TimeLimit): boolean {
  return limit === null || minutes <= limit;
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
