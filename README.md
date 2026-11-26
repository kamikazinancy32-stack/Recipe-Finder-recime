# Recime: Reactive Recipe Finder

**FEM15 lab: Angular Signals.** A recipe finder where users search by name or ingredient, filter by
cooking time and see results update instantly. All app state is managed with Angular Signals
(`signal()`, `computed()`, `effect()`), with **no RxJS, no router, no services and no API calls**.

Built with **Angular 22** (standalone components, zoneless change detection, `OnPush`).

```bash
npm install
npm start        # http://localhost:4200
npm run build    # production build → dist/recipe-finder
npm test         # 19 Vitest unit tests
```

### Project structure

```
src/app/
├── app.ts / app.html / app.css   ← the Recipe Finder: ALL state + the static recipe data
├── components/                   ← presentational pieces (inputs in, outputs out)
│   ├── site-header/  hero/  recipe-filters/  recipe-card/  empty-state/  site-footer/  icon/
├── views/                        ← extra screens, also presentational
│   ├── recipe-detail/  meal-plan/  groceries/  settings/
├── models/                       ← TypeScript interfaces & types
└── utils/                        ← pure helper functions (filtering, sorting, grocery merging)
```

---

## 1. Functional requirements: how each one is met

| Requirement | How it's met | Where |
| --- | --- | --- |
| Display a list of recipes from a static array (name, ingredients, cookTime, image) | 20 typed recipe objects (pasta, salads, breakfast, chicken, rice, soups, desserts), **defined in the component file**. They're held in a `signal()` and rendered as cards with `@for … track recipe.id`. | [app.ts L538](src/app/app.ts#L538), [app.ts L123](src/app/app.ts#L123) |
| Search input that filters by name **or** ingredient | The search box emits each keystroke, and `App` stores it with `searchQueryState.set()`. `filteredRecipes` matches case-insensitively against the name *and* every ingredient. Cards matched only by ingredient show a "Contains garlic" label. | [recipe-filters.html](src/app/components/recipe-filters/recipe-filters.html), [app.ts L183](src/app/app.ts#L183) |
| Slider or numeric input for max cook/prep time | A range slider (10–90 min, step 5) sets the `maxCookTime` signal. Its label ("Up to 30 min" / "Any duration") is a `computed()`, reused as `aria-valuetext`. | [recipe-filters.ts](src/app/components/recipe-filters/recipe-filters.ts) |
| Show the total number of filtered recipes using `computed()` | `filteredCount = computed(() => this.filteredRecipes().length)`, shown as "N recipes of 20" in a live region so screen readers announce changes. | [app.ts L197](src/app/app.ts#L197) |
| Auto-update the list when search or filter values change | The grid reads `filteredRecipes()` directly, so Angular re-renders only when a signal it depends on changes. There are no subscriptions and no manual refresh. | [app.html](src/app/app.html) |
| Placeholder message when no recipes match | `@if (filteredCount() > 0) … @else` shows an illustrated **"No recipes found"** message with a **Clear filters** button. | [app.html L80](src/app/app.html#L80) |
| Log filter/search changes with `effect()` | One effect logs search changes and another logs cook-time changes to the console (details in section 3). | [app.ts L282-297](src/app/app.ts#L282-L297) |

## 2. UI requirements

| Requirement | How it's met |
| --- | --- |
| Clean card layout with image, title and prep time | Each [recipe card](src/app/components/recipe-card/) shows the photo, category, title, description, cook time, ingredient count and a ❤ button. A broken image falls back to an illustrated placeholder. |
| Responsive: single column on mobile, grid on larger screens | `grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr))` gives one column on phones and 2–4 on larger screens. Tested at 136 / 176 / 205 / 375 / 820 / 1440 px with no horizontal scrolling. |
| Hover/focus states for buttons and filters | Every button, chip, card, input, select and slider thumb has a hover style and a clear `:focus-visible` ring. Cards lift on hover. |
| Consistent colour scheme and typography | One set of design tokens in [styles.css](src/styles.css): a light-blue palette (plus a matching dark palette), one typeface (Plus Jakarta Sans), shared radii and shadows, and reusable `.btn`, `.panel` and `.input` classes. |

## 3. Technical guidelines

### ✅ `signal()` holds the recipes array, search query and filter value

```ts
// app.ts, section "1. Writable signals"
private readonly recipesState     = signal<readonly Recipe[]>(RECIPES); // recipes array
private readonly searchQueryState = signal(this.savedFilters.searchQuery); // search query
private readonly maxCookTimeState = signal(this.savedFilters.maxCookTime); // filter value
private readonly categoryState    = signal<CategoryFilter>(...);
private readonly sortByState      = signal<SortOption>(...);       // stretch: sorting
private readonly favoriteIdsState = signal<readonly number[]>(...); // stretch: favourites
private readonly themeState       = signal<Theme>(...);             // stretch: light/dark
private readonly activeViewState  = signal<View>('discover');      // navigation (no router)
```

- **Encapsulation:** writable signals are `private`. The template and tests read them through `.asReadonly()` views, and only `App`'s methods change them.
- **`.set()`** replaces a value: `setSearchQuery`, `setMaxCookTime` (clamped to the slider range), `setCategory`, `setSortBy`, `clearFilters`, `navigate`.
- **`.update()`** computes the next value from the previous one, immutably:
  ```ts
  toggleFavorite(id: number) {
    this.favoriteIdsState.update((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  }
  toggleTheme() {
    this.themeState.update((t) => (t === 'dark' ? 'light' : 'dark'));
  }
  ```

### ✅ `computed()` derives the filtered list (and everything else)

```ts
readonly filteredRecipes = computed(() => {
  const query = this.normalizedQuery();
  const maxCookTime = this.maxCookTimeState();
  const category = this.categoryState();
  const matching = this.recipesState().filter((recipe) =>
    recipe.cookTime <= maxCookTime &&
    (category === 'All' || recipe.category === category) &&
    matchesQuery(recipe, query));
  return sortRecipes(matching, this.sortByState());
});
readonly filteredCount = computed(() => this.filteredRecipes().length);
```

Other derived values are computed rather than stored:

| Computed | Derives |
| --- | --- |
| `averageCookTime` | average time of the visible recipes |
| `matchedIngredients` | the ingredient behind each "Contains …" label |
| `hasActiveFilters` | enables/disables **Clear filters** |
| `categoryOptions` | category chips with counts |
| `favoriteRecipes`, `favoriteCount` | the favorites list and the nav badge |
| `selectedRecipe` | the recipe shown on the detail screen |
| `week`, `groceryItems`, `groceryGroups`, `groceryProgress` | the meal plan and an auto-built grocery list |

### ✅ `effect()` for side effects only

| Effect | What it does |
| --- | --- |
| Search logger | `console.info` on every search change. It reads the match count with `untracked()`, so a category or sort change does **not** re-run it (unit-tested). |
| Cook-time logger | Logs every change to the max-time filter. |
| Filter persistence *(stretch)* | Saves `{ searchQuery, maxCookTime, category, sortBy }` to `localStorage`, and restores them on the next visit. |
| Favorites / plan / list persistence | Saves those to `localStorage`. |
| Theme + accessibility *(stretch)* | Writes `data-theme` and the accessibility settings onto `<html>`, then saves them. |
| Page title | Keeps the browser-tab title in sync with the current screen. |

No effect calculates state that the template displays; that's always `computed()`.

### ✅ No routing, no services, no async calls, static data in the component file

| Guideline | How it's followed |
| --- | --- |
| **No routing** | `@angular/router` is **not installed**. The visible screen is the `activeView` **signal**, switched in the template with `@switch (activeView())`. The URL never changes. After each switch, focus moves to `<main>` for screen-reader users. |
| **No services** | There are no `@Injectable` classes. `App` owns all state. Child components are presentational: they receive values through signal **`input()`**s and report user actions through **`output()`**s, e.g. `<app-recipe-filters [searchQuery]="searchQuery()" (searchChange)="setSearchQuery($event)" />`. |
| **No async API calls** | None. Images are static URLs; there's no `HttpClient` and no `fetch`. |
| **Static data in the component file** | `const RECIPES` lives at the bottom of [app.ts](src/app/app.ts#L538). Pure helpers (filter, sort, grocery merge) are plain functions in `utils/`, not services, so they're easy to unit-test. |

## 4. Stretch goals: all four done

| Stretch goal | Implementation |
| --- | --- |
| ✅ **Favorites toggle** with another signal | `favoriteIdsState` + ❤ on every card + a Favorites screen + a live badge in the nav. |
| ✅ **Persist search/filter state** via `effect()` | Search text, max time, category and sort are saved on every change and restored on reload. |
| ✅ **Sorting** (e.g. shortest cook time first) | A "Sort by" menu (Featured / Quickest first / Longest first / Name A–Z) backed by the `sortBy` signal and applied inside `filteredRecipes`. |
| ✅ **Light/dark theme toggle** managed by a signal | The ☀/🌙 button in the header (and Settings) flips `themeState`. An effect writes `data-theme` on `<html>`, and CSS tokens switch to a full dark palette. The first visit follows the system preference. |

## 5. Evaluation criteria

| Criterion | Evidence |
| --- | --- |
| **Signal usage (30%)** | Private writable signals with read-only views; `.set()` vs immutable `.update()` used correctly; signal `input()`/`output()` for component communication; `linkedSignal` for per-recipe UI state on the detail screen. |
| **Computed & derived state (25%)** | Filtering, sorting, counts, averages, ingredient matches, favorites, chips, the weekly plan and the whole grocery list are all `computed()`, often chained (meal plan → grocery items → groups → progress). |
| **Effects & reactivity (20%)** | Logging effects with precise dependencies (`untracked`), persistence effects (filters, favorites, plan, list, theme), a DOM-sync effect (theme/settings on `<html>`) and a title-sync effect. |
| **UI responsiveness & accessibility (15%)** | Fluid layouts from a 136 px Apple Watch to desktop; zero axe-core violations on every screen in **both** themes; skip link, labelled controls, live regions, `aria-pressed`, `role="switch"`, native modal `<dialog>`, visible focus, and focus moved on screen change. |
| **Code quality (10%)** | Standalone `OnPush` components, strict types, presentational components with typed inputs/outputs, pure tested helpers, and no subscriptions or manual change detection. |

**Verification:** `ng build` passes with no warnings and `ng test` passes **19/19**. A browser run checked search, ingredient search, the slider, sorting, the empty state, clearing filters, filter persistence, favorites, the theme toggle and its persistence, the planner and the grocery list at six screen sizes.

---

## 6. My touch: how I made the UI my own

The lab asked for a simple recipe finder. I wanted it to feel like a real food app I'd actually use, so I designed it around that idea.

### Brand & look
- **Name: Recime.** Short, friendly, and about *my* recipes.
- **Logo: a chef's hat.** A white hat with a soft-blue band on a rounded blue tile, used in the header and as the browser-tab icon.
- **Light, calm blue palette.** I moved away from a typical orange/green food look to a clean light-blue UI: soft blue backgrounds, white cards, one strong blue (`#2563eb`) for actions, and red reserved for the favorites heart.
- **A matching dark mode.** Navy surfaces with brighter blue accents, built from the same tokens so every screen switches at once. Both themes pass WCAG AA contrast.
- **Simple, modern typography.** One rounded sans-serif (Plus Jakarta Sans) with heavy headings, so it reads like an app.
- **Small details:** a hero search bar with "Popular" quick tags; floating cards on the hero photo ("10 recipes in 30 min or less", "meals planned this week"); cards that lift on hover; a heart that "pops" when you save a recipe; and a "Contains garlic" label that explains why a recipe matched.

### More than Discover and Favorites
I wanted the finder to be the start of a real cooking workflow, so I added four screens. They're still driven by the same `activeView` signal, so there's no router:
1. **Recipe view:** servings, step-by-step method, an ingredient checklist to tick off while cooking, and one-tap actions to save, add to the grocery list, or add to a day of the meal plan.
2. **Meal Plan:** a 7-day × breakfast/lunch/dinner planner. "+ Add" opens a searchable recipe picker that suggests recipes that suit the slot first.
3. **Grocery List:** built *automatically* from the meal plan, with shared ingredients merged into one line. Group it by aisle or by recipe, tick items off with a progress bar, and add your own items.
4. **Settings:** theme, text size, high contrast, reduce motion and underlined links, plus a button to clear saved data.

### Responsive all the way down to the wrist
- **Desktop:** a top navigation bar with live count badges and the theme toggle.
- **Phones:** an app-style **bottom tab bar** within thumb reach.
- **Apple Watch (136–205 px):** icon-only tabs, compact cards and hidden secondary text, so it's still usable on a watch. A `disabled-adaptations` meta tag makes watchOS render at its real width.

### Accessibility as a feature
I made accessibility something users can control from Settings, and I checked every screen in both themes with an automated accessibility scanner (axe-core).
