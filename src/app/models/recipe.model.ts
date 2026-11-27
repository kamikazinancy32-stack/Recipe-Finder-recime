/** The fixed set of categories a recipe can belong to. */
export type RecipeCategory =
  | 'Pasta'
  | 'Salads'
  | 'Breakfast'
  | 'Chicken'
  | 'Rice & Grains'
  | 'Soups'
  | 'Desserts';

export interface Recipe {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly ingredients: readonly string[];
  /** Hands-on preparation time in minutes. */
  readonly prepTime: number;
  /** Cooking time in minutes. */
  readonly cookTime: number;
  /** Absolute image URL. May be empty; the UI falls back to a placeholder. */
  readonly image: string;
  readonly category: RecipeCategory;
  readonly servings: number;
  readonly steps: readonly string[];
}

/** A time limit in minutes, or `null` for "no limit". */
export type TimeLimit = number | null;

/** Search + filter values, saved to localStorage so they survive a reload. */
export interface FilterState {
  readonly searchQuery: string;
  readonly maxPrepTime: TimeLimit;
  readonly maxCookTime: TimeLimit;
}
