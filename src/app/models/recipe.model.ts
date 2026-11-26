/** The fixed set of categories a recipe can belong to. */
export type RecipeCategory =
  | 'Pasta'
  | 'Salads'
  | 'Breakfast'
  | 'Chicken'
  | 'Rice & Grains'
  | 'Soups'
  | 'Desserts';

/** The category filter also allows "All", which means no category filtering. */
export type CategoryFilter = RecipeCategory | 'All';

/** How the visible recipe list is ordered. */
export type SortOption = 'featured' | 'time-asc' | 'time-desc' | 'name';

export interface Recipe {
  readonly id: number;
  readonly name: string;
  readonly description: string;
  readonly ingredients: readonly string[];
  /** Total cooking/preparation time in minutes. */
  readonly cookTime: number;
  /** Absolute image URL. May be empty; the UI falls back to a placeholder. */
  readonly image: string;
  readonly category: RecipeCategory;
  readonly servings: number;
  readonly steps: readonly string[];
}

/** A category option shown in the filter bar, with the number of recipes in it. */
export interface CategoryOption {
  readonly value: CategoryFilter;
  readonly count: number;
}

/** Search + filter values, saved to localStorage so they survive a reload. */
export interface FilterState {
  readonly searchQuery: string;
  readonly maxCookTime: number;
  readonly category: CategoryFilter;
  readonly sortBy: SortOption;
}
