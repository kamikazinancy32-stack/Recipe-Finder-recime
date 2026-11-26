import { TestBed } from '@angular/core/testing';
import { App, STORAGE_KEYS } from './app';
import { APP_NAME } from './app.constants';

/** All state lives in the App component, so these tests drive it directly. */
describe('App (Recime)', () => {
  let app: App;
  const flush = () => TestBed.tick(); // runs pending effects + change detection

  beforeEach(async () => {
    localStorage.clear();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined); // jsdom has no scrolling
    await TestBed.configureTestingModule({ imports: [App] }).compileComponents();
    const fixture = TestBed.createComponent(App);
    app = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => vi.restoreAllMocks());

  // ── signal() + computed(): core lab requirements ──
  it('shows every recipe when no filters are active', () => {
    expect(app.totalCount()).toBe(20);
    expect(app.filteredCount()).toBe(20);
    expect(app.hasActiveFilters()).toBe(false);
  });

  it('searches recipe names case-insensitively', () => {
    app.setSearchQuery('  PANCAKES ');
    expect(app.filteredRecipes().map((r) => r.name)).toEqual(['Fluffy Buttermilk Pancakes']);
  });

  it('searches ingredients and reports which ingredient matched', () => {
    app.setSearchQuery('saffron');
    expect(app.filteredRecipes().map((r) => r.name)).toEqual(['Seafood Paella']);
    expect(app.matchedIngredients().get(12)).toBe('saffron');
  });

  it('filters by max cook time and updates the count', () => {
    app.setMaxCookTime(20);
    expect(app.filteredCount()).toBeGreaterThan(0);
    expect(app.filteredRecipes().every((r) => r.cookTime <= 20)).toBe(true);
  });

  it('combines search, category and time filters', () => {
    app.setSearchQuery('garlic');
    app.setCategory('Pasta');
    app.setMaxCookTime(30);
    expect(app.filteredRecipes().map((r) => r.name)).toEqual(['Basil Pesto Farfalle', 'Garlic Shrimp Spaghetti']);
  });

  it('shows the empty-state placeholder when nothing matches, and clearFilters restores all', () => {
    const fixture = TestBed.createComponent(App);
    const component = fixture.componentInstance;
    component.setSearchQuery('dragonfruit');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-empty-state h2')?.textContent).toBe('No recipes found');
    expect(el.querySelectorAll('app-recipe-card').length).toBe(0);

    app.setSearchQuery('dragonfruit');
    expect(app.filteredCount()).toBe(0);

    app.clearFilters();
    expect(app.searchQuery()).toBe('');
    expect(app.selectedCategory()).toBe('All');
    expect(app.sortBy()).toBe('featured');
    expect(app.filteredCount()).toBe(20);
  });

  // ── Stretch goal: sorting ──
  it('sorts by shortest cook time first without mutating the source array', () => {
    const original = app.recipes();
    app.setSortBy('time-asc');
    const times = app.filteredRecipes().map((r) => r.cookTime);
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(app.recipes()).toBe(original);
    expect(app.hasActiveFilters()).toBe(true);
  });

  // ── Stretch goal: favourites ──
  it('toggles favourites immutably', () => {
    const before = app.favoriteIds();
    app.toggleFavorite(3);
    app.toggleFavorite(7);
    expect(app.favoriteIds()).not.toBe(before);
    expect(app.favoriteRecipes().map((r) => r.id)).toEqual([3, 7]);
    app.toggleFavorite(3);
    expect(app.isFavorite(3)).toBe(false);
    expect(app.favoriteCount()).toBe(1);
  });

  // ── effect(): logging ──
  it('logs search changes, but not category changes, through an effect', () => {
    const log = vi.mocked(console.info);
    log.mockClear();
    app.setSearchQuery('soup');
    flush();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Search query changed → "soup"'));

    log.mockClear();
    app.setCategory('Desserts');
    flush();
    expect(log).not.toHaveBeenCalled();
  });

  // ── Stretch goal: persist search/filter state via effect ──
  it('persists search, filter and sort state to localStorage', () => {
    app.setSearchQuery('pasta');
    app.setMaxCookTime(40);
    app.setSortBy('name');
    flush();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.filters) ?? '{}')).toEqual({
      searchQuery: 'pasta',
      maxCookTime: 40,
      category: 'All',
      sortBy: 'name',
    });
  });

  it('restores saved filters on start-up', async () => {
    localStorage.setItem(
      STORAGE_KEYS.filters,
      JSON.stringify({ searchQuery: 'soup', maxCookTime: 40, category: 'Soups', sortBy: 'time-asc' }),
    );
    const fresh = TestBed.createComponent(App).componentInstance;
    expect(fresh.searchQuery()).toBe('soup');
    expect(fresh.filteredRecipes().every((r) => r.category === 'Soups' && r.cookTime <= 40)).toBe(true);
  });

  // ── Stretch goal: light/dark theme via signal + effect ──
  it('toggles the theme and applies it to <html>', () => {
    app.setTheme('light');
    flush();
    expect(document.documentElement.dataset['theme']).toBe('light');
    app.toggleTheme();
    flush();
    expect(app.theme()).toBe('dark');
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.theme) ?? '""')).toBe('dark');
  });

  // ── Navigation without a router ──
  it('switches views with a signal and opens recipe details', () => {
    app.openRecipe(7);
    expect(app.activeView()).toBe('recipe');
    expect(app.selectedRecipe()?.name).toBe('Fluffy Buttermilk Pancakes');
    app.navigate('favorites');
    expect(app.activeView()).toBe('favorites');
  });

  it('renders the brand and all five navigation buttons', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand-name')?.textContent).toContain(APP_NAME);
    const labels = [...el.querySelectorAll('nav[aria-label="Main"] .label-long')].map((n) => n.textContent?.trim());
    expect(labels).toEqual(['Discover', 'Favorites', 'Meal Plan', 'Groceries', 'Settings']);
    expect(el.querySelectorAll('app-recipe-card').length).toBe(20);
  });

  // ── Meal plan → grocery list (computed from computed) ──
  it('builds the grocery list from the meal plan, merging shared ingredients', () => {
    app.assignMeal({ day: 'Mon', slot: 'Dinner', recipeId: 2 });
    app.assignMeal({ day: 'Tue', slot: 'Dinner', recipeId: 3 });
    app.assignMeal({ day: 'Mon', slot: 'Dinner', recipeId: 2 }); // replaces, no duplicate
    expect(app.plannedMealCount()).toBe(2);
    const garlic = app.groceryItems().filter((item) => item.name === 'garlic');
    expect(garlic).toHaveLength(1);
    expect([...garlic[0].recipes].sort()).toEqual(['Basil Pesto Farfalle', 'Garlic Shrimp Spaghetti']);

    app.toggleGroceryChecked('garlic');
    expect(app.groceryChecked()).toBe(1);
    app.removeMeal({ day: 'Tue', slot: 'Dinner' });
    expect(app.groceryRecipes().map((r) => r.id)).toEqual([2]);
  });
});
