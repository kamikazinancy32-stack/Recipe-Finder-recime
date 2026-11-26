export const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type WeekDay = (typeof WEEK_DAYS)[number];

export const DAY_NAMES: Readonly<Record<WeekDay, string>> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const MEAL_SLOTS = ['Breakfast', 'Lunch', 'Dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];

/** One recipe placed in one slot of the weekly plan. */
export interface PlanEntry {
  readonly day: WeekDay;
  readonly slot: MealSlot;
  readonly recipeId: number;
}

export type Aisle =
  | 'Produce'
  | 'Meat & Seafood'
  | 'Dairy & Eggs'
  | 'Bakery'
  | 'Pantry'
  | 'Herbs & Spices'
  | 'Other';

/** A single line on the grocery list. */
export interface GroceryItem {
  /** Stable key used to remember the checked state. */
  readonly key: string;
  readonly name: string;
  readonly aisle: Aisle;
  /** Names of the recipes that need this ingredient (empty for custom items). */
  readonly recipes: readonly string[];
  readonly custom: boolean;
  readonly checked: boolean;
}

export interface GroceryGroup {
  readonly label: string;
  readonly items: readonly GroceryItem[];
}
