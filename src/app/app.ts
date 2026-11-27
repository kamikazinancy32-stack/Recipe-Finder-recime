import { ViewportScroller } from '@angular/common';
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
import { RecipeCard } from './components/recipe-card/recipe-card';
import { RecipeFilters } from './components/recipe-filters/recipe-filters';
import { SiteFooter } from './components/site-footer/site-footer';
import { SiteHeader } from './components/site-header/site-header';
import { NavView, View } from './models/app.model';
import { FilterState, Recipe, TimeLimit } from './models/recipe.model';
import { findMatchedIngredients, matchesQuery, withinLimit } from './utils/recipe-utils';
import { loadFromStorage, saveToStorage } from './utils/storage';
import { AboutView } from './views/about/about-view';
import { HomeView } from './views/home/home-view';
import { RecipeDetailView } from './views/recipe-detail/recipe-detail-view';

/** localStorage keys for everything the app remembers between visits. */
export const STORAGE_KEYS = {
  filters: 'healthy-recipe-finder:filters',
} as const;

const VIEW_TITLES: Readonly<Record<NavView, string>> = {
  home: 'Healthy meals, zero fuss',
  about: 'About',
  recipes: 'Recipes',
};

/**
 * Healthy Recipe Finder.
 *
 * Following the lab guidelines, this one component owns ALL application state:
 * no router (the visible page is a signal), no services (child components get
 * data through signal inputs and report back through outputs), and the static
 * recipe data is defined at the bottom of this file.
 *
 *   1. signal()   – writable source state
 *   2. computed() – everything derived from it
 *   3. effect()   – side effects only (logging, localStorage, page title)
 *   4. methods    – the only places state changes (.set / .update, always immutable)
 */
@Component({
  selector: 'app-root',
  imports: [SiteHeader, SiteFooter, HomeView, AboutView, RecipeFilters, RecipeCard, EmptyState, RecipeDetailView],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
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

  private readonly recipesState = signal<readonly Recipe[]>(RECIPES);
  private readonly searchQueryState = signal(this.savedFilters.searchQuery);
  private readonly maxPrepTimeState = signal<TimeLimit>(this.savedFilters.maxPrepTime);
  private readonly maxCookTimeState = signal<TimeLimit>(this.savedFilters.maxCookTime);

  // Navigation without a router.
  private readonly activeViewState = signal<View>('home');
  private readonly selectedRecipeIdState = signal<number | null>(null);

  // Read-only views: the template and tests can read these, but only methods can write.
  readonly recipes = this.recipesState.asReadonly();
  readonly searchQuery = this.searchQueryState.asReadonly();
  readonly maxPrepTime = this.maxPrepTimeState.asReadonly();
  readonly maxCookTime = this.maxCookTimeState.asReadonly();
  readonly activeView = this.activeViewState.asReadonly();

  // ═══════════════════════════ 2. Computed signals ═══════════════════════════

  /** Search text trimmed and lower-cased once, so matching is case-insensitive. */
  private readonly normalizedQuery = computed(() => this.searchQueryState().trim().toLowerCase());

  /** THE core derived state: recipes matching the search and both time limits. */
  readonly filteredRecipes = computed(() => {
    const query = this.normalizedQuery();
    const maxPrep = this.maxPrepTimeState();
    const maxCook = this.maxCookTimeState();
    return this.recipesState().filter(
      (recipe) =>
        withinLimit(recipe.prepTime, maxPrep) && withinLimit(recipe.cookTime, maxCook) && matchesQuery(recipe, query),
    );
  });

  /** Total number of filtered recipes (required by the lab). */
  readonly filteredCount = computed(() => this.filteredRecipes().length);
  readonly totalCount = computed(() => this.recipesState().length);

  /** Why a recipe matched, e.g. "Contains garlic" (only for ingredient matches). */
  readonly matchedIngredients = computed(() =>
    findMatchedIngredients(this.filteredRecipes(), this.normalizedQuery()),
  );

  readonly hasActiveFilters = computed(
    () => this.normalizedQuery() !== '' || this.maxPrepTimeState() !== null || this.maxCookTimeState() !== null,
  );

  readonly recipesById = computed(
    () => new Map(this.recipesState().map((recipe) => [recipe.id, recipe] as const)),
  );

  readonly selectedRecipe = computed(() => {
    const id = this.selectedRecipeIdState();
    return id === null ? undefined : this.recipesById().get(id);
  });

  /** Browser-tab title for the current page. */
  private readonly pageTitle = computed(() => {
    const view = this.activeViewState();
    const label = view === 'recipe' ? (this.selectedRecipe()?.name ?? 'Recipe not found') : VIEW_TITLES[view];
    return `${label} · ${APP_NAME}`;
  });

  // ═══════════════════════════ 3. Effects (side effects only) ═══════════════════════════

  constructor() {
    // Logs search changes. The match count is read with `untracked`, so this effect
    // depends ONLY on the search query (a time-filter change won't re-run it).
    effect(() => {
      const query = this.searchQueryState();
      const matches = untracked(this.filteredCount);
      console.info(
        `[Recipe Finder] Search query changed → "${query}" (${matches} matching ${matches === 1 ? 'recipe' : 'recipes'})`,
      );
    });

    // Logs time-filter changes.
    effect(() => {
      const prep = this.maxPrepTimeState();
      const cook = this.maxCookTimeState();
      console.info(`[Recipe Finder] Time filters changed → prep: ${describeLimit(prep)}, cook: ${describeLimit(cook)}`);
    });

    // Persists search/filter state so it survives a reload.
    effect(() => {
      const filters: FilterState = {
        searchQuery: this.searchQueryState(),
        maxPrepTime: this.maxPrepTimeState(),
        maxCookTime: this.maxCookTimeState(),
      };
      saveToStorage(STORAGE_KEYS.filters, filters);
    });

    // Keeps the browser-tab title in sync with the current page.
    effect(() => this.title.setTitle(this.pageTitle()));
  }

  // ═══════════════════════════ 4. Methods (the only way state changes) ═══════════════════════════

  // ── Navigation ──
  navigate(view: View): void {
    this.activeViewState.set(view);
    this.scroller.scrollToPosition([0, 0]);
    // After the new page renders, move keyboard/screen-reader focus to it.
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

  // ── Search & filters ──
  setSearchQuery(query: string): void {
    this.searchQueryState.set(query);
  }

  setMaxPrepTime(minutes: TimeLimit): void {
    this.maxPrepTimeState.set(normalizeLimit(minutes));
  }

  setMaxCookTime(minutes: TimeLimit): void {
    this.maxCookTimeState.set(normalizeLimit(minutes));
  }

  clearFilters(): void {
    this.searchQueryState.set('');
    this.maxPrepTimeState.set(null);
    this.maxCookTimeState.set(null);
  }
}

// ═══════════════════════════ Helpers & validation ═══════════════════════════

/** Rejects NaN and negative numbers, which would hide every recipe. */
function normalizeLimit(minutes: TimeLimit): TimeLimit {
  return minutes === null || Number.isNaN(minutes) || minutes < 0 ? null : minutes;
}

function describeLimit(limit: TimeLimit): string {
  return limit === null ? 'any' : `${limit} min`;
}

function isTimeLimit(value: unknown): value is TimeLimit {
  return value === null || (typeof value === 'number' && value >= 0);
}

function isFilterState(value: unknown): value is FilterState {
  const candidate = value as Partial<FilterState> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    typeof candidate.searchQuery === 'string' &&
    isTimeLimit(candidate.maxPrepTime) &&
    isTimeLimit(candidate.maxCookTime)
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
    prepTime: 10,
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
    prepTime: 10,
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
    prepTime: 10,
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
    prepTime: 15,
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
    prepTime: 15,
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
    prepTime: 15,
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
    prepTime: 10,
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
    prepTime: 10,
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
    prepTime: 15,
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
    prepTime: 20,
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
    prepTime: 20,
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
    prepTime: 20,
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
    prepTime: 15,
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
    prepTime: 15,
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
    prepTime: 15,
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
    prepTime: 10,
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
    prepTime: 10,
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
    prepTime: 30,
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
    prepTime: 15,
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
    prepTime: 25,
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

/** Default search/filter state: no query and no time limits. */
const DEFAULT_FILTERS: FilterState = {
  searchQuery: '',
  maxPrepTime: null,
  maxCookTime: null,
};
