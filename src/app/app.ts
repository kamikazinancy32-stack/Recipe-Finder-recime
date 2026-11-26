import { DOCUMENT, ViewportScroller } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { APP_NAME } from './app.constants';
import { EmptyState } from './components/empty-state/empty-state';
import { Hero } from './components/hero/hero';
import { Icon } from './components/icon/icon';
import { RecipeCard } from './components/recipe-card/recipe-card';
import { RecipeFilters } from './components/recipe-filters/recipe-filters';
import { SiteFooter } from './components/site-footer/site-footer';
import { SiteHeader } from './components/site-header/site-header';
import { DEFAULT_SETTINGS, Settings, Theme, View } from './models/app.model';
import { MealSlot, PlanEntry, WeekDay } from './models/planner.model';
import { CategoryFilter, FilterState, Recipe, SortOption } from './models/recipe.model';
import { formatCookTime } from './utils/format-cook-time';
import {
  GroceryGrouping,
  TOTAL_MEAL_SLOTS,
  buildGroceryItems,
  buildWeek,
  customItemKey,
  groupGroceryItems,
  isPlanEntryArray,
  normalizeItemName,
  sameSlot,
} from './utils/planner-utils';
import {
  COOK_TIME_MIN,
  QUICK_COOK_TIME,
  buildCategoryOptions,
  cookTimeCeiling,
  findMatchedIngredients,
  matchesQuery,
  sortRecipes,
} from './utils/recipe-utils';
import { isNumberArray, isStringArray, loadFromStorage, saveToStorage } from './utils/storage';
import { GroceriesView } from './views/groceries/groceries-view';
import { MealPlanView } from './views/meal-plan/meal-plan-view';
import { RecipeDetailView } from './views/recipe-detail/recipe-detail-view';
import { SettingsView } from './views/settings/settings-view';

/** localStorage keys for everything the app remembers between visits. */
export const STORAGE_KEYS = {
  filters: 'recime:filters',
  favorites: 'recime:favorite-ids',
  mealPlan: 'recime:meal-plan',
  groceryRecipes: 'recime:grocery-recipes',
  groceryCustom: 'recime:grocery-custom',
  groceryChecked: 'recime:grocery-checked',
  settings: 'recime:settings',
  theme: 'recime:theme',
} as const;

const VIEW_TITLES: Readonly<Record<Exclude<View, 'recipe'>, string>> = {
  discover: 'Discover',
  favorites: 'Favorites',
  'meal-plan': 'Meal Plan',
  groceries: 'Grocery List',
  settings: 'Settings',
};

/**
 * Recime: the Reactive Recipe Finder.
 *
 * Following the lab guidelines, this one component owns ALL application state:
 * no router (the visible screen is a signal), no services (child components get
 * data through signal inputs and report back through outputs), and the static
 * recipe data is defined at the bottom of this file.
 *
 *   1. signal()   – writable source state
 *   2. computed() – everything derived from it
 *   3. effect()   – side effects only (logging, localStorage, <html> attributes, title)
 *   4. methods    – the only places state changes (.set / .update, always immutable)
 */
@Component({
  selector: 'app-root',
  imports: [
    SiteHeader,
    SiteFooter,
    Hero,
    RecipeFilters,
    RecipeCard,
    EmptyState,
    Icon,
    RecipeDetailView,
    MealPlanView,
    GroceriesView,
    SettingsView,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly title = inject(Title);
  private readonly scroller = inject(ViewportScroller);
  private readonly injector = inject(Injector);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  /** Filter values from the last visit (or defaults). Read once at start-up. */
  private readonly savedFilters: FilterState = loadFromStorage(
    STORAGE_KEYS.filters,
    DEFAULT_FILTERS,
    isFilterState,
  );

  // ═══════════════════════════ 1. Writable signals ═══════════════════════════

  // Lab core: recipes, search query and cook-time filter.
  private readonly recipesState = signal<readonly Recipe[]>(RECIPES);
  private readonly searchQueryState = signal(this.savedFilters.searchQuery);
  private readonly maxCookTimeState = signal(this.savedFilters.maxCookTime);
  private readonly categoryState = signal<CategoryFilter>(this.savedFilters.category);
  private readonly sortByState = signal<SortOption>(this.savedFilters.sortBy);

  // Stretch goals: favourites and theme.
  private readonly favoriteIdsState = signal<readonly number[]>(
    loadFromStorage(STORAGE_KEYS.favorites, [], isNumberArray),
  );
  private readonly themeState = signal<Theme>(
    loadFromStorage(STORAGE_KEYS.theme, prefersDark() ? 'dark' : 'light', isTheme),
  );

  // Navigation without a router.
  private readonly activeViewState = signal<View>('discover');
  private readonly selectedRecipeIdState = signal<number | null>(null);

  // Meal plan & grocery list.
  private readonly mealPlanState = signal<readonly PlanEntry[]>(
    loadFromStorage(STORAGE_KEYS.mealPlan, [], isPlanEntryArray),
  );
  private readonly groceryRecipeIdsState = signal<readonly number[]>(
    loadFromStorage(STORAGE_KEYS.groceryRecipes, [], isNumberArray),
  );
  private readonly groceryCustomState = signal<readonly string[]>(
    loadFromStorage(STORAGE_KEYS.groceryCustom, [], isStringArray),
  );
  private readonly groceryCheckedState = signal<readonly string[]>(
    loadFromStorage(STORAGE_KEYS.groceryChecked, [], isStringArray),
  );
  private readonly groceryGroupingState = signal<GroceryGrouping>('aisle');

  // Accessibility preferences.
  private readonly settingsState = signal<Settings>(
    loadFromStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS, isSettings),
  );

  // Read-only views: the template and tests can read these, but only methods can write.
  readonly recipes = this.recipesState.asReadonly();
  readonly searchQuery = this.searchQueryState.asReadonly();
  readonly maxCookTime = this.maxCookTimeState.asReadonly();
  readonly selectedCategory = this.categoryState.asReadonly();
  readonly sortBy = this.sortByState.asReadonly();
  readonly favoriteIds = this.favoriteIdsState.asReadonly();
  readonly theme = this.themeState.asReadonly();
  readonly activeView = this.activeViewState.asReadonly();
  readonly mealPlan = this.mealPlanState.asReadonly();
  readonly groceryGrouping = this.groceryGroupingState.asReadonly();
  readonly settings = this.settingsState.asReadonly();

  // ═══════════════════════════ 2. Computed signals ═══════════════════════════

  /** Search text trimmed and lower-cased once, so matching is case-insensitive. */
  private readonly normalizedQuery = computed(() => this.searchQueryState().trim().toLowerCase());

  /** Slider maximum: the longest recipe, rounded up to the slider step. */
  readonly cookTimeLimit = computed(() => cookTimeCeiling(this.recipesState()));

  /** THE core derived state: recipes matching search + category + max time, then sorted. */
  readonly filteredRecipes = computed(() => {
    const query = this.normalizedQuery();
    const maxCookTime = this.maxCookTimeState();
    const category = this.categoryState();
    const matching = this.recipesState().filter(
      (recipe) =>
        recipe.cookTime <= maxCookTime &&
        (category === 'All' || recipe.category === category) &&
        matchesQuery(recipe, query),
    );
    return sortRecipes(matching, this.sortByState());
  });

  /** Total number of filtered recipes (required by the lab). */
  readonly filteredCount = computed(() => this.filteredRecipes().length);
  readonly totalCount = computed(() => this.recipesState().length);

  readonly averageCookTime = computed(() => {
    const visible = this.filteredRecipes();
    return visible.length === 0
      ? 0
      : Math.round(visible.reduce((sum, recipe) => sum + recipe.cookTime, 0) / visible.length);
  });

  /** Why a recipe matched, e.g. "Contains garlic" (only for ingredient matches). */
  readonly matchedIngredients = computed(() =>
    findMatchedIngredients(this.filteredRecipes(), this.normalizedQuery()),
  );

  readonly hasActiveFilters = computed(
    () =>
      this.normalizedQuery() !== '' ||
      this.categoryState() !== 'All' ||
      this.sortByState() !== 'featured' ||
      this.maxCookTimeState() < this.cookTimeLimit(),
  );

  readonly categoryOptions = computed(() => buildCategoryOptions(this.recipesState()));
  readonly quickRecipeCount = computed(
    () => this.recipesState().filter((recipe) => recipe.cookTime <= QUICK_COOK_TIME).length,
  );
  readonly accentImage = computed(
    () => this.recipesState().find((recipe) => recipe.category === 'Breakfast')?.image ?? '',
  );

  readonly recipesById = computed(
    () => new Map(this.recipesState().map((recipe) => [recipe.id, recipe] as const)),
  );
  private readonly favoriteIdSet = computed(() => new Set(this.favoriteIdsState()));
  readonly favoriteRecipes = computed(() =>
    this.favoriteIdsState()
      .map((id) => this.recipesById().get(id))
      .filter((recipe): recipe is Recipe => recipe !== undefined),
  );
  readonly favoriteCount = computed(() => this.favoriteRecipes().length);
  readonly favoritesCookTime = computed(() =>
    formatCookTime(this.favoriteRecipes().reduce((sum, recipe) => sum + recipe.cookTime, 0)),
  );

  readonly selectedRecipe = computed(() => {
    const id = this.selectedRecipeIdState();
    return id === null ? undefined : this.recipesById().get(id);
  });

  // Meal plan
  readonly week = computed(() => buildWeek(this.mealPlanState(), this.recipesById()));
  readonly plannedMealCount = computed(() => this.mealPlanState().length);
  readonly weeklyCookTime = computed(() => this.week().reduce((sum, day) => sum + day.totalCookTime, 0));
  readonly totalMealSlots = TOTAL_MEAL_SLOTS;

  // Grocery list: derived entirely from the meal plan + extras, never stored itself.
  readonly groceryRecipes = computed<readonly Recipe[]>(() => {
    const byId = this.recipesById();
    const ids = new Set([...this.mealPlanState().map((entry) => entry.recipeId), ...this.groceryRecipeIdsState()]);
    return [...ids].map((id) => byId.get(id)).filter((recipe): recipe is Recipe => recipe !== undefined);
  });
  readonly groceryItems = computed(() =>
    buildGroceryItems(this.groceryRecipes(), this.groceryCustomState(), this.groceryCheckedState()),
  );
  readonly groceryGroups = computed(() =>
    groupGroceryItems(this.groceryItems(), this.groceryRecipes(), this.groceryGroupingState()),
  );
  readonly groceryTotal = computed(() => this.groceryItems().length);
  readonly groceryChecked = computed(() => this.groceryItems().filter((item) => item.checked).length);
  readonly groceryRemaining = computed(() => this.groceryTotal() - this.groceryChecked());
  readonly groceryProgress = computed(() =>
    this.groceryTotal() === 0 ? 0 : Math.round((this.groceryChecked() / this.groceryTotal()) * 100),
  );

  /** Browser-tab title for the current screen. */
  private readonly pageTitle = computed(() => {
    const view = this.activeViewState();
    const label = view === 'recipe' ? (this.selectedRecipe()?.name ?? 'Recipe not found') : VIEW_TITLES[view];
    return `${label} · ${APP_NAME}`;
  });

  // ═══════════════════════════ 3. Effects (side effects only) ═══════════════════════════

  constructor() {
    // Logs search changes. The match count is read with `untracked`, so this effect
    // depends ONLY on the search query (a category change won't re-run it).
    effect(() => {
      const query = this.searchQueryState();
      const matches = untracked(this.filteredCount);
      console.info(
        `[Recime] Search query changed → "${query}" (${matches} matching ${matches === 1 ? 'recipe' : 'recipes'})`,
      );
    });

    // Logs cook-time filter changes.
    effect(() => {
      const minutes = this.maxCookTimeState();
      const unlimited = minutes >= untracked(this.cookTimeLimit);
      console.info(`[Recime] Max cooking time changed → ${unlimited ? 'any duration' : `${minutes} min`}`);
    });

    // Stretch goal: persists search/filter/sort state so it survives a reload.
    effect(() => {
      const filters: FilterState = {
        searchQuery: this.searchQueryState(),
        maxCookTime: this.maxCookTimeState(),
        category: this.categoryState(),
        sortBy: this.sortByState(),
      };
      saveToStorage(STORAGE_KEYS.filters, filters);
    });

    // Persists favourites, the meal plan and the grocery list.
    effect(() => saveToStorage(STORAGE_KEYS.favorites, this.favoriteIdsState()));
    effect(() => saveToStorage(STORAGE_KEYS.mealPlan, this.mealPlanState()));
    effect(() => {
      saveToStorage(STORAGE_KEYS.groceryRecipes, this.groceryRecipeIdsState());
      saveToStorage(STORAGE_KEYS.groceryCustom, this.groceryCustomState());
      saveToStorage(STORAGE_KEYS.groceryChecked, this.groceryCheckedState());
    });

    // Stretch goal: applies the theme and accessibility settings to <html> and saves them.
    effect(() => {
      const theme = this.themeState();
      const { textSize, highContrast, reduceMotion, underlineLinks } = this.settingsState();
      const root = this.document.documentElement;
      root.dataset['theme'] = theme;
      root.dataset['textSize'] = textSize;
      root.dataset['contrast'] = highContrast ? 'high' : 'normal';
      root.dataset['motion'] = reduceMotion ? 'reduce' : 'normal';
      root.dataset['links'] = underlineLinks ? 'underline' : 'normal';
      saveToStorage(STORAGE_KEYS.theme, theme);
      saveToStorage(STORAGE_KEYS.settings, this.settingsState());
    });

    // Keeps the browser-tab title in sync with the current screen.
    effect(() => this.title.setTitle(this.pageTitle()));
  }

  // ═══════════════════════════ 4. Methods (the only way state changes) ═══════════════════════════

  // ── Navigation ──
  navigate(view: View): void {
    this.activeViewState.set(view);
    this.scroller.scrollToPosition([0, 0]);
    // After the new screen renders, move keyboard/screen-reader focus to it.
    afterNextRender(() => this.main().nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }

  openRecipe(recipeId: number): void {
    this.selectedRecipeIdState.set(recipeId);
    this.navigate('recipe');
  }

  /** Moves focus to <main>. A "#fragment" href alone would not move keyboard focus. */
  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  // ── Search, filters & sorting ──
  setSearchQuery(query: string): void {
    this.searchQueryState.set(query);
  }

  setMaxCookTime(minutes: number): void {
    if (!Number.isNaN(minutes)) {
      this.maxCookTimeState.set(Math.min(Math.max(minutes, COOK_TIME_MIN), this.cookTimeLimit()));
    }
  }

  setCategory(category: CategoryFilter): void {
    this.categoryState.set(category);
  }

  setSortBy(sortBy: SortOption): void {
    this.sortByState.set(sortBy);
  }

  clearFilters(): void {
    this.searchQueryState.set('');
    this.categoryState.set('All');
    this.sortByState.set('featured');
    this.maxCookTimeState.set(this.cookTimeLimit());
  }

  /** Scrolls from the hero to the results (the search itself is already live). */
  protected scrollToResults(): void {
    this.scroller.scrollToAnchor('explore');
  }

  protected browseCategory(category: CategoryFilter): void {
    this.setCategory(category);
    this.scrollToResults();
  }

  // ── Favourites ──
  toggleFavorite(recipeId: number): void {
    this.favoriteIdsState.update((ids) =>
      ids.includes(recipeId) ? ids.filter((id) => id !== recipeId) : [...ids, recipeId],
    );
  }

  clearFavorites(): void {
    this.favoriteIdsState.set([]);
  }

  isFavorite(recipeId: number): boolean {
    return this.favoriteIdSet().has(recipeId);
  }

  // ── Theme & settings ──
  toggleTheme(): void {
    this.themeState.update((theme) => (theme === 'dark' ? 'light' : 'dark'));
  }

  setTheme(theme: Theme): void {
    this.themeState.set(theme);
  }

  updateSettings(settings: Settings): void {
    this.settingsState.set(settings);
  }

  resetSettings(): void {
    this.settingsState.set(DEFAULT_SETTINGS);
  }

  // ── Meal plan ──
  assignMeal(entry: PlanEntry): void {
    this.mealPlanState.update((entries) => [...entries.filter((item) => !sameSlot(item, entry)), entry]);
  }

  removeMeal(slot: { day: WeekDay; slot: MealSlot }): void {
    this.mealPlanState.update((entries) => entries.filter((item) => !sameSlot(item, slot)));
  }

  clearMealPlan(): void {
    this.mealPlanState.set([]);
  }

  // ── Grocery list ──
  isOnGroceryList(recipeId: number): boolean {
    return this.groceryRecipeIdsState().includes(recipeId);
  }

  toggleGroceryRecipe(recipeId: number): void {
    this.groceryRecipeIdsState.update((ids) =>
      ids.includes(recipeId) ? ids.filter((id) => id !== recipeId) : [...ids, recipeId],
    );
  }

  addGroceryItem(name: string): void {
    const trimmed = name.trim();
    const exists = this.groceryCustomState().some((item) => normalizeItemName(item) === normalizeItemName(trimmed));
    if (trimmed && !exists) {
      this.groceryCustomState.update((items) => [...items, trimmed]);
    }
  }

  removeGroceryItem(name: string): void {
    this.groceryCustomState.update((items) => items.filter((item) => item !== name));
    this.groceryCheckedState.update((keys) => keys.filter((key) => key !== customItemKey(name)));
  }

  toggleGroceryChecked(key: string): void {
    this.groceryCheckedState.update((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );
  }

  uncheckAllGroceries(): void {
    this.groceryCheckedState.set([]);
  }

  /** Removes extra recipes, custom items and ticks. Planned meals stay in the plan. */
  clearGroceryExtras(): void {
    this.groceryRecipeIdsState.set([]);
    this.groceryCustomState.set([]);
    this.groceryCheckedState.set([]);
  }

  setGroceryGrouping(grouping: GroceryGrouping): void {
    this.groceryGroupingState.set(grouping);
  }

  /** Clears favourites, the plan and the list (preferences are kept). */
  clearAllData(): void {
    this.clearFavorites();
    this.clearMealPlan();
    this.clearGroceryExtras();
  }
}

// ═══════════════════════════ Helpers & validation ═══════════════════════════

function prefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

function isSettings(value: unknown): value is Settings {
  const candidate = value as Partial<Settings> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    ['default', 'large', 'x-large'].includes(candidate.textSize as string) &&
    typeof candidate.highContrast === 'boolean' &&
    typeof candidate.reduceMotion === 'boolean' &&
    typeof candidate.underlineLinks === 'boolean'
  );
}

const SORT_OPTIONS: readonly SortOption[] = ['featured', 'time-asc', 'time-desc', 'name'];

function isFilterState(value: unknown): value is FilterState {
  const candidate = value as Partial<FilterState> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof candidate.searchQuery === 'string' &&
    typeof candidate.maxCookTime === 'number' &&
    typeof candidate.category === 'string' &&
    SORT_OPTIONS.includes(candidate.sortBy as SortOption)
  );
}

// ═══════════════════════════ Static recipe data ═══════════════════════════
// Defined in the component file, as the lab guidelines require. No API calls.

/** Builds a sized, compressed Unsplash image URL from a photo id. */
function unsplash(photoId: string): string {
  return `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=800&h=600&q=75`;
}

const RECIPES: readonly Recipe[] = [
  {
    id: 1,
    name: 'Creamy Tuscan Chicken Fettuccine',
    description:
      'Silky ribbons of fettuccine tossed with seared chicken, sun-dried tomatoes and wilted spinach in a garlicky parmesan cream.',
    ingredients: ['fettuccine', 'chicken breast', 'sun-dried tomatoes', 'spinach', 'garlic', 'heavy cream', 'parmesan'],
    cookTime: 35,
    servings: 4,
    image: unsplash('1551183053-bf91a1d81141'),
    category: 'Pasta',
    steps: [
      'Cook the fettuccine in well-salted water until al dente, then drain.',
      'Season and sear the chicken until golden and cooked through. Slice it.',
      'Soften the garlic and sun-dried tomatoes, then add the cream and parmesan.',
      'Wilt in the spinach, toss through the pasta and chicken, and serve.',
    ],
  },
  {
    id: 2,
    name: 'Basil Pesto Farfalle',
    description:
      'A bright weeknight pasta with homemade basil pesto, sweet cherry tomatoes and a handful of peppery rocket.',
    ingredients: ['farfalle', 'basil', 'pine nuts', 'parmesan', 'garlic', 'olive oil', 'cherry tomatoes', 'rocket'],
    cookTime: 20,
    servings: 4,
    image: unsplash('1473093295043-cdd812d0e601'),
    category: 'Pasta',
    steps: [
      'Cook the farfalle until al dente and keep a cup of pasta water.',
      'Blitz the basil, pine nuts, parmesan, garlic and olive oil into a pesto.',
      'Toss the pasta with the pesto, loosening it with a splash of pasta water.',
      'Fold in the halved tomatoes and rocket just before serving.',
    ],
  },
  {
    id: 3,
    name: 'Garlic Shrimp Spaghetti',
    description:
      'Juicy shrimp sizzled in butter, garlic and chilli, finished with lemon zest and parsley over al dente spaghetti.',
    ingredients: ['spaghetti', 'shrimp', 'garlic', 'butter', 'chilli flakes', 'lemon', 'parsley', 'cherry tomatoes'],
    cookTime: 25,
    servings: 2,
    image: unsplash('1563379926898-05f4575a45d8'),
    category: 'Pasta',
    steps: [
      'Cook the spaghetti until just al dente.',
      'Melt the butter with garlic and chilli, then add the shrimp and tomatoes.',
      'Cook until the shrimp turn pink, about 3 minutes.',
      'Toss in the spaghetti with lemon zest, juice and parsley.',
    ],
  },
  {
    id: 4,
    name: 'Slow-Simmered Penne Bolognese',
    description:
      'A rich, deeply savoury beef and tomato ragù simmered low and slow, then folded through penne with plenty of parmesan.',
    ingredients: ['penne', 'ground beef', 'onion', 'carrot', 'celery', 'tomato passata', 'red wine', 'parmesan'],
    cookTime: 75,
    servings: 6,
    image: unsplash('1621996346565-e3dbc646d9a9'),
    category: 'Pasta',
    steps: [
      'Gently cook the diced onion, carrot and celery until soft.',
      'Brown the beef, then deglaze the pan with the red wine.',
      'Add the passata and simmer on low for at least an hour.',
      'Toss with the cooked penne and finish with parmesan.',
    ],
  },
  {
    id: 5,
    name: 'Mediterranean Walnut Salad',
    description:
      'Crisp greens, toasted walnuts, red onion, olives and creamy feta with a sharp lemon and oregano vinaigrette.',
    ingredients: ['mixed greens', 'walnuts', 'feta', 'red onion', 'olives', 'carrot', 'lemon', 'olive oil', 'oregano'],
    cookTime: 15,
    servings: 2,
    image: unsplash('1540189549336-e6e99c3679fe'),
    category: 'Salads',
    steps: [
      'Toast the walnuts in a dry pan until fragrant.',
      'Whisk the lemon juice, olive oil and oregano into a dressing.',
      'Toss the greens, onion, carrot and olives with the dressing.',
      'Top with crumbled feta and the walnuts.',
    ],
  },
  {
    id: 6,
    name: 'Rainbow Chickpea Power Bowl',
    description:
      'A colourful, crunchy bowl of chickpeas, avocado, roasted sweet potato and pickled radish with a tahini drizzle.',
    ingredients: ['chickpeas', 'avocado', 'sweet potato', 'cherry tomatoes', 'red cabbage', 'radish', 'lettuce', 'tahini'],
    cookTime: 30,
    servings: 2,
    image: unsplash('1512621776951-a57141f2eefd'),
    category: 'Salads',
    steps: [
      'Roast the cubed sweet potato at 200°C for 20 minutes.',
      'Rinse the chickpeas and slice the radish, cabbage and avocado.',
      'Arrange everything in bowls over the lettuce.',
      'Drizzle with tahini thinned with lemon and water.',
    ],
  },
  {
    id: 7,
    name: 'Fluffy Buttermilk Pancakes',
    description:
      'Tall, tender diner-style pancakes with golden edges, served with sliced banana and a generous pour of maple syrup.',
    ingredients: ['flour', 'buttermilk', 'eggs', 'butter', 'baking powder', 'sugar', 'banana', 'maple syrup'],
    cookTime: 25,
    servings: 4,
    image: unsplash('1567620905732-2d1ec7ab7445'),
    category: 'Breakfast',
    steps: [
      'Whisk the flour, sugar and baking powder together.',
      'Mix in the buttermilk, eggs and melted butter until just combined.',
      'Cook ladlefuls on a hot buttered pan until bubbles form, then flip.',
      'Stack and serve with banana and maple syrup.',
    ],
  },
  {
    id: 8,
    name: 'Blueberry Banana French Toast',
    description:
      'Thick slices of brioche soaked in vanilla custard, pan-fried until caramelised and piled with fresh fruit.',
    ingredients: ['brioche', 'eggs', 'milk', 'vanilla', 'cinnamon', 'blueberries', 'banana', 'powdered sugar'],
    cookTime: 20,
    servings: 2,
    image: unsplash('1484723091739-30a097e8f929'),
    category: 'Breakfast',
    steps: [
      'Whisk the eggs, milk, vanilla and cinnamon in a shallow dish.',
      'Soak the brioche slices for 20 seconds on each side.',
      'Fry in butter until golden and caramelised.',
      'Top with blueberries, banana and a dusting of sugar.',
    ],
  },
  {
    id: 9,
    name: 'Lemon Herb Grilled Chicken',
    description:
      'Chicken breasts marinated in lemon, garlic and rosemary, grilled until charred and served with sweet peppers.',
    ingredients: ['chicken breast', 'lemon', 'garlic', 'rosemary', 'olive oil', 'bell peppers', 'zucchini'],
    cookTime: 30,
    servings: 4,
    image: unsplash('1532550907401-a500c9a57435'),
    category: 'Chicken',
    steps: [
      'Marinate the chicken in lemon, garlic, rosemary and olive oil.',
      'Grill the sliced peppers and zucchini until charred.',
      'Grill the chicken for 6 to 7 minutes per side.',
      'Rest for 5 minutes, then slice and serve with the vegetables.',
    ],
  },
  {
    id: 10,
    name: 'Herb-Roasted Sunday Chicken',
    description:
      'A whole chicken rubbed with herb butter and roasted in a cast-iron pan until the skin is golden and crackling.',
    ingredients: ['whole chicken', 'butter', 'thyme', 'garlic', 'lemon', 'parsley', 'carrots', 'onion'],
    cookTime: 90,
    servings: 6,
    image: unsplash('1598103442097-8b74394b95c6'),
    category: 'Chicken',
    steps: [
      'Mash the butter with thyme, parsley and garlic.',
      'Rub it under and over the skin, and stuff the cavity with lemon.',
      'Roast on a bed of carrots and onion at 200°C for about 80 minutes.',
      'Rest for 10 minutes before carving.',
    ],
  },
  {
    id: 11,
    name: 'Butter Chicken with Basmati',
    description:
      'Tender chicken in a mellow, spiced tomato and butter sauce, finished with cream and served over fluffy basmati rice.',
    ingredients: ['chicken thighs', 'yogurt', 'garam masala', 'tomato', 'butter', 'cream', 'ginger', 'garlic', 'basmati rice'],
    cookTime: 45,
    servings: 4,
    image: unsplash('1588166524941-3bf61a9c41db'),
    category: 'Chicken',
    steps: [
      'Marinate the chicken in yogurt and garam masala.',
      'Sear the chicken, then set it aside.',
      'Cook the ginger, garlic and tomato in butter, then blend until smooth.',
      'Return the chicken, stir in the cream and serve over basmati.',
    ],
  },
  {
    id: 12,
    name: 'Seafood Paella',
    description:
      'Saffron-scented rice cooked in one wide pan with prawns, peppers and peas, crowned with lemon wedges.',
    ingredients: ['paella rice', 'prawns', 'saffron', 'chorizo', 'bell peppers', 'peas', 'garlic', 'lemon', 'chicken stock'],
    cookTime: 55,
    servings: 6,
    image: unsplash('1512058564366-18510be2db19'),
    category: 'Rice & Grains',
    steps: [
      'Fry the chorizo, peppers and garlic in a wide pan.',
      'Stir in the rice, then the saffron-infused stock. Do not stir again.',
      'Simmer for 18 minutes, adding the prawns and peas near the end.',
      'Rest under a towel for 5 minutes and serve with lemon.',
    ],
  },
  {
    id: 13,
    name: 'Crispy Tofu Rice Bowl',
    description:
      'Golden pan-fried tofu with sticky rice, edamame, sweetcorn and pickled cabbage, all drizzled with soy-ginger glaze.',
    ingredients: ['tofu', 'jasmine rice', 'edamame', 'sweetcorn', 'red cabbage', 'cherry tomatoes', 'soy sauce', 'ginger'],
    cookTime: 30,
    servings: 2,
    image: unsplash('1546069901-ba9599a7e63c'),
    category: 'Rice & Grains',
    steps: [
      'Cook the jasmine rice.',
      'Press and cube the tofu, then pan-fry until crisp.',
      'Simmer the soy sauce and ginger into a glaze and toss the tofu in it.',
      'Build bowls with rice, tofu, edamame, corn, cabbage and tomatoes.',
    ],
  },
  {
    id: 14,
    name: 'Salmon & Quinoa Harvest Bowl',
    description:
      'Flaky roasted salmon on herby quinoa with green beans, blistered tomatoes and a sprinkle of toasted seeds.',
    ingredients: ['salmon', 'quinoa', 'green beans', 'cherry tomatoes', 'pumpkin seeds', 'lemon', 'dill', 'olive oil'],
    cookTime: 35,
    servings: 2,
    image: unsplash('1547592180-85f173990554'),
    category: 'Rice & Grains',
    steps: [
      'Simmer the quinoa for 15 minutes, then fluff it with dill and lemon.',
      'Roast the salmon and tomatoes at 200°C for 12 minutes.',
      'Blanch the green beans for 3 minutes.',
      'Serve everything together, topped with pumpkin seeds.',
    ],
  },
  {
    id: 15,
    name: 'Roasted Butternut Squash Soup',
    description:
      'A velvety, gently spiced soup of roasted squash and onion, topped with crumbled feta and toasted pumpkin seeds.',
    ingredients: ['butternut squash', 'onion', 'garlic', 'vegetable stock', 'nutmeg', 'feta', 'pumpkin seeds'],
    cookTime: 40,
    servings: 4,
    image: unsplash('1476718406336-bb5a9690ee2a'),
    category: 'Soups',
    steps: [
      'Roast the cubed squash, onion and garlic until caramelised.',
      'Simmer with the stock and a pinch of nutmeg for 10 minutes.',
      'Blend until velvety smooth and season to taste.',
      'Serve topped with feta and pumpkin seeds.',
    ],
  },
  {
    id: 16,
    name: 'Thai Red Curry Soup',
    description:
      'A fragrant coconut broth with red curry paste, crisp vegetables, Thai basil and a gentle kick of chilli.',
    ingredients: ['red curry paste', 'coconut milk', 'eggplant', 'red chilli', 'thai basil', 'lime', 'fish sauce', 'garlic'],
    cookTime: 35,
    servings: 4,
    image: unsplash('1455619452474-d2be8b1e70cd'),
    category: 'Soups',
    steps: [
      'Fry the curry paste and garlic until fragrant.',
      'Add the coconut milk and an equal amount of water, and bring to a simmer.',
      'Add the eggplant and chilli and cook until tender.',
      'Season with fish sauce and lime, and finish with Thai basil.',
    ],
  },
  {
    id: 17,
    name: 'Shrimp Miso Ramen',
    description:
      'Slurp-worthy noodles in a savoury miso broth with seared shrimp, snap peas and jammy soft-boiled eggs.',
    ingredients: ['ramen noodles', 'shrimp', 'white miso', 'eggs', 'snap peas', 'ginger', 'garlic', 'sesame seeds'],
    cookTime: 30,
    servings: 2,
    image: unsplash('1569718212165-3a8278d5f624'),
    category: 'Soups',
    steps: [
      'Boil the eggs for 6.5 minutes, then chill and peel them.',
      'Simmer stock with ginger and garlic, then whisk in the miso off the heat.',
      'Sear the shrimp and blanch the snap peas.',
      'Add noodles to bowls, ladle over the broth and add the toppings.',
    ],
  },
  {
    id: 18,
    name: 'Triple Chocolate Fudge Cake',
    description:
      'Three layers of moist cocoa sponge, glossy ganache drip and swirls of whipped chocolate buttercream.',
    ingredients: ['flour', 'cocoa powder', 'dark chocolate', 'eggs', 'butter', 'sugar', 'buttermilk', 'heavy cream'],
    cookTime: 80,
    servings: 12,
    image: unsplash('1578985545062-69928b1d9587'),
    category: 'Desserts',
    steps: [
      'Bake three cocoa sponges at 175°C for 25 minutes and let them cool.',
      'Whip the butter, sugar and cocoa into a buttercream.',
      'Layer and frost the sponges.',
      'Pour warm chocolate ganache over the top so it drips down the sides.',
    ],
  },
  {
    id: 19,
    name: 'Strawberry Vanilla Panna Cotta',
    description:
      'A silky, barely-set vanilla cream topped with macerated strawberries. Elegant, simple and made ahead.',
    ingredients: ['heavy cream', 'milk', 'vanilla', 'gelatin', 'sugar', 'strawberries', 'mint'],
    cookTime: 20,
    servings: 6,
    image: unsplash('1488477181946-6428a0291777'),
    category: 'Desserts',
    steps: [
      'Bloom the gelatin in a little cold milk.',
      'Warm the cream, sugar and vanilla, then dissolve the gelatin in it.',
      'Pour into glasses and chill for at least 4 hours.',
      'Top with sugared strawberries and mint.',
    ],
  },
  {
    id: 20,
    name: 'Raspberry Cream Sponge',
    description:
      'Light vanilla sponge layered with raspberry jam and whipped cream, crowned with fresh raspberries.',
    ingredients: ['flour', 'eggs', 'sugar', 'vanilla', 'raspberries', 'raspberry jam', 'heavy cream'],
    cookTime: 60,
    servings: 8,
    image: unsplash('1565958011703-44f9829ba187'),
    category: 'Desserts',
    steps: [
      'Whisk the eggs and sugar until thick and pale, then fold in the flour.',
      'Bake in two tins at 180°C for 22 minutes, then let them cool.',
      'Spread one sponge with jam and whipped cream.',
      'Add the second sponge and crown it with cream and raspberries.',
    ],
  },
];

/** Default search/filter state: no query, no time limit, every category, featured order. */
const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  maxCookTime: cookTimeCeiling(RECIPES),
  category: 'All',
  sortBy: 'featured',
};
