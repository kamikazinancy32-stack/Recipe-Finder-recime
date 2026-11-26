import { TestBed } from '@angular/core/testing';
import { FAVORITES_STORAGE_KEY, RecipeStore } from './recipe-store';

describe('RecipeStore', () => {
  let store: RecipeStore;

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    TestBed.configureTestingModule({});
    store = TestBed.inject(RecipeStore);
  });

  afterEach(() => vi.restoreAllMocks());

  it('shows every recipe when no filters are active', () => {
    expect(store.totalCount()).toBeGreaterThanOrEqual(12);
    expect(store.filteredCount()).toBe(store.totalCount());
    expect(store.hasActiveFilters()).toBe(false);
  });

  it('searches recipe names case-insensitively', () => {
    store.setSearchQuery('  PANCAKES ');
    expect(store.filteredRecipes().map((r) => r.name)).toEqual(['Fluffy Buttermilk Pancakes']);
    expect(store.hasActiveFilters()).toBe(true);
  });

  it('searches ingredients and reports the matched ingredient', () => {
    store.setSearchQuery('saffron');
    expect(store.filteredRecipes().map((r) => r.name)).toEqual(['Seafood Paella']);
    expect(store.matchedIngredients().get(12)).toBe('saffron');
  });

  it('filters by maximum cooking time and recomputes the count', () => {
    store.setMaxCookTime(20);
    expect(store.filteredCount()).toBeGreaterThan(0);
    expect(store.filteredRecipes().every((r) => r.cookTime <= 20)).toBe(true);
  });

  it('combines search, category and time filters', () => {
    store.setSearchQuery('garlic');
    store.setCategory('Pasta');
    store.setMaxCookTime(30);
    const names = store.filteredRecipes().map((r) => r.name);
    expect(names).toEqual(['Basil Pesto Farfalle', 'Garlic Shrimp Spaghetti']);
  });

  it('returns an empty list when nothing matches, and clearFilters restores everything', () => {
    store.setSearchQuery('dragonfruit');
    expect(store.filteredCount()).toBe(0);
    expect(store.averageCookTime()).toBe(0);

    store.clearFilters();
    expect(store.searchQuery()).toBe('');
    expect(store.selectedCategory()).toBe('All');
    expect(store.maxCookTime()).toBe(store.cookTimeLimit());
    expect(store.filteredCount()).toBe(store.totalCount());
  });

  it('clamps the max cooking time to the slider range', () => {
    store.setMaxCookTime(1);
    expect(store.maxCookTime()).toBe(10);
    store.setMaxCookTime(999);
    expect(store.maxCookTime()).toBe(store.cookTimeLimit());
  });

  it('toggles favourites immutably and derives the favourite list', () => {
    const before = store.favoriteIds();
    store.toggleFavorite(3);
    store.toggleFavorite(7);

    expect(store.favoriteIds()).not.toBe(before);
    expect(store.favoriteIds()).toEqual([3, 7]);
    expect(store.favoriteCount()).toBe(2);
    expect(store.isFavorite(3)).toBe(true);
    expect(store.favoriteRecipes().map((r) => r.id)).toEqual([3, 7]);

    store.toggleFavorite(3);
    expect(store.isFavorite(3)).toBe(false);
    expect(store.favoriteCount()).toBe(1);

    store.clearFavorites();
    expect(store.favoriteCount()).toBe(0);
  });

  it('persists favourites to localStorage through an effect', () => {
    store.toggleFavorite(5);
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(FAVORITES_STORAGE_KEY) ?? '[]')).toEqual([5]);
  });

  it('logs search changes through an effect', () => {
    TestBed.tick();
    const log = vi.mocked(console.info);
    log.mockClear();

    store.setSearchQuery('soup');
    TestBed.tick();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Search query changed → "soup"'));

    // Changing only the category must not re-run the search effect.
    log.mockClear();
    store.setCategory('Desserts');
    TestBed.tick();
    expect(log).not.toHaveBeenCalled();
  });
});
