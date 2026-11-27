import { TestBed } from '@angular/core/testing';
import { App, STORAGE_KEYS } from './app';
import { APP_NAME } from './app.constants';

/** All state lives in the App component, so these tests drive it directly. */
describe('App (Healthy Recipe Finder)', () => {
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

  it('filters by max prep time and max cook time', () => {
    app.setMaxPrepTime(10);
    expect(app.filteredRecipes().every((r) => r.prepTime <= 10)).toBe(true);
    const prepOnly = app.filteredCount();

    app.setMaxCookTime(20);
    expect(app.filteredRecipes().every((r) => r.prepTime <= 10 && r.cookTime <= 20)).toBe(true);
    expect(app.filteredCount()).toBeLessThan(prepOnly);
    expect(app.hasActiveFilters()).toBe(true);
  });

  it('treats invalid time limits as "no limit"', () => {
    app.setMaxCookTime(Number.NaN);
    expect(app.maxCookTime()).toBeNull();
    expect(app.filteredCount()).toBe(20);
  });

  it('combines search and time filters', () => {
    app.setSearchQuery('garlic');
    app.setMaxCookTime(30);
    expect(app.filteredRecipes().map((r) => r.name)).toContain('Garlic Shrimp Spaghetti');
    expect(app.filteredRecipes().every((r) => r.cookTime <= 30)).toBe(true);
  });

  it('shows the empty-state placeholder when nothing matches, and clearFilters restores all', async () => {
    const fixture = TestBed.createComponent(App);
    const component = fixture.componentInstance;
    component.navigate('recipes');
    component.setSearchQuery('dragonfruit');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-empty-state h2')?.textContent).toBe('No recipes found');
    expect(el.querySelectorAll('app-recipe-card').length).toBe(0);

    component.clearFilters();
    expect(component.searchQuery()).toBe('');
    expect(component.maxPrepTime()).toBeNull();
    expect(component.maxCookTime()).toBeNull();
    expect(component.filteredCount()).toBe(20);
  });

  // ── effect(): logging ──
  it('logs search changes, but not time-filter changes, through the search effect', () => {
    const log = vi.mocked(console.info);
    log.mockClear();
    app.setSearchQuery('soup');
    flush();
    expect(log).toHaveBeenCalledWith(expect.stringContaining('Search query changed → "soup"'));

    log.mockClear();
    app.setMaxPrepTime(15);
    flush();
    expect(log).not.toHaveBeenCalledWith(expect.stringContaining('Search query changed'));
    expect(log).toHaveBeenCalledWith(expect.stringContaining('prep: 15 min'));
  });

  // ── Persist search/filter state via effect ──
  it('persists search and filter state to localStorage', () => {
    app.setSearchQuery('pasta');
    app.setMaxPrepTime(10);
    app.setMaxCookTime(45);
    flush();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEYS.filters) ?? '{}')).toEqual({
      searchQuery: 'pasta',
      maxPrepTime: 10,
      maxCookTime: 45,
    });
  });

  it('restores saved filters on start-up', () => {
    localStorage.setItem(
      STORAGE_KEYS.filters,
      JSON.stringify({ searchQuery: 'soup', maxPrepTime: null, maxCookTime: 35 }),
    );
    const fresh = TestBed.createComponent(App).componentInstance;
    expect(fresh.searchQuery()).toBe('soup');
    expect(fresh.maxCookTime()).toBe(35);
    expect(fresh.filteredRecipes().every((r) => r.cookTime <= 35)).toBe(true);
  });

  // ── Navigation without a router ──
  it('starts on Home, switches pages with a signal and opens recipe details', () => {
    expect(app.activeView()).toBe('home');
    app.openRecipe(7);
    expect(app.activeView()).toBe('recipe');
    expect(app.selectedRecipe()?.name).toBe('Fluffy Buttermilk Pancakes');
    app.navigate('about');
    expect(app.activeView()).toBe('about');
  });

  it('renders the brand, the three nav links and the recipe grid', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.brand-name')?.textContent).toContain(APP_NAME);
    const labels = [...el.querySelectorAll('nav[aria-label="Main"] .nav-link')].map((n) => n.textContent?.trim());
    expect(labels).toEqual(['Home', 'About', 'Recipes']);

    fixture.componentInstance.navigate('recipes');
    await fixture.whenStable();
    expect(el.querySelectorAll('app-recipe-card').length).toBe(20);
  });

  it('opens and closes the mobile menu', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const toggle = el.querySelector<HTMLButtonElement>('.menu-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('#site-menu')?.classList).toContain('is-open');

    el.querySelector<HTMLButtonElement>('#site-menu .nav-link')!.click(); // navigating closes it
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});
