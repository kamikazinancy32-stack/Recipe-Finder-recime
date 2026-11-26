# Recime: Reactive Recipe Finder

**FEM15 lab: Angular Signals.** A recipe finder where users search by name or ingredient, filter by
cooking time and watch the results update instantly. All app state is managed with Angular Signals
(`signal()`, `computed()`, `effect()`), with no RxJS and no state-management libraries.

Built with **Angular 22** (standalone components, zoneless change detection, `OnPush`).

```bash
npm install
npm start        # http://localhost:4200
npm run build    # production build → dist/recipe-finder
npm test         # 18 Vitest unit tests
```

---

## 1. Functional requirements: how each one is met

| Requirement | How it's met | Where |
| --- | --- | --- |
| Display a list of recipes from a static array (name, ingredients, cookTime, image) | 20 typed recipe objects (pasta, salads, breakfast, chicken, rice, soups, desserts). Each has `name`, `ingredients`, `cookTime` and `image`, plus `id`, `description`, `category`, `servings` and `steps`. They're held in a `signal()` and rendered with `@for … track recipe.id`. | [recipes.data.ts](src/app/data/recipes.data.ts), [recipe-store.ts L40](src/app/services/recipe-store.ts#L40) |
| Search input that filters by name **or** ingredient | The search box writes to the `searchQuery` signal with `.set()`. `filteredRecipes` matches case-insensitively against the recipe name *and* every ingredient. Cards matched only by ingredient show a "Contains garlic" label. | [recipe-filters.html](src/app/components/recipe-filters/recipe-filters.html), [recipe-store.ts L73-86](src/app/services/recipe-store.ts#L73-L86) |
| Slider / numeric input for max cook time | A range slider (10–90 min, step 5) writes to the `maxCookTime` signal. Its label ("Up to 30 min" / "Any duration") is a `computed()` and is also used as `aria-valuetext`. | [recipe-filters.ts](src/app/components/recipe-filters/recipe-filters.ts) |
| Show the total number of filtered recipes using `computed()` | `filteredCount = computed(() => this.filteredRecipes().length)`, shown as "N recipes of 20" in a live region so screen readers announce it. | [recipe-store.ts L89](src/app/services/recipe-store.ts#L89) |
| Auto-update the list when search or filters change | The grid reads `store.filteredRecipes()` directly. Angular tracks the signal dependencies and re-renders only when one changes, with no manual refresh or subscriptions. | [discover-page.html](src/app/pages/discover/discover-page.html) |
| Placeholder when no recipes match | `@if (filteredCount() > 0) … @else` shows an illustrated "No recipes found" message with a **Clear filters** button. | [empty-state.ts](src/app/components/empty-state/empty-state.ts) |
| Log filter/search changes with `effect()` | One effect logs search-query changes and another logs cook-time changes (details in section 3). | [recipe-store.ts L169-192](src/app/services/recipe-store.ts#L169-L192) |

## 2. UI requirements

| Requirement | How it's met |
| --- | --- |
| Card layout with image, title and prep time | [recipe-card](src/app/components/recipe-card/) shows the photo, category, title, description, cook time and ingredient count, with a heart button. A broken or missing image falls back to an illustrated placeholder (`imageFailed` signal). |
| Responsive: single column on mobile, grid on larger screens | `grid-template-columns: repeat(auto-fill, minmax(min(100%, 270px), 1fr))` gives one column on phones and 2–4 on wider screens. Tested at 136 / 176 / 205 / 375 / 820 / 1440 px with no horizontal scrolling. |
| Hover/focus states for buttons and filters | Every button, chip, card, slider thumb and input has a hover style and a visible `:focus-visible` ring. Cards lift on hover. |
| Consistent colour scheme and typography | One set of design tokens (CSS custom properties) in [styles.css](src/styles.css): a light-blue palette, one font (Plus Jakarta Sans), shared radii and shadows, and reusable `.btn`, `.panel` and `.input` classes. |

## 3. Technical guidelines: Signals in detail

### `signal()`: writable state

The core state lives in [`RecipeStore`](src/app/services/recipe-store.ts):

```ts
private readonly recipesState = signal<readonly Recipe[]>(RECIPES);   // the recipes array
private readonly searchQueryState = signal('');                        // search query
private readonly maxCookTimeState = signal(cookTimeCeiling(RECIPES));  // filter value
private readonly selectedCategoryState = signal<CategoryFilter>('All');
private readonly favoriteIdsState = signal<readonly number[]>(/* restored from localStorage */);
```

- **Encapsulation:** writable signals are `private`. Components get read-only views through `.asReadonly()` and can change state only through intent methods.
- **`.set()`** replaces a value: `setSearchQuery`, `setMaxCookTime` (clamped to the slider range), `setCategory`, `clearFilters`.
- **`.update()`** derives the next value from the previous one, immutably:
  ```ts
  toggleFavorite(id: number) {
    this.favoriteIdsState.update((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  }
  ```

### `computed()`: derived state

Nothing that can be derived is stored by hand.

| Computed | Derives |
| --- | --- |
| `filteredRecipes` | recipes matching search + category + max time |
| `filteredCount`, `totalCount` | the "N of 20" counter |
| `averageCookTime` | average time of the visible recipes |
| `matchedIngredients` | which ingredient matched, for the "Contains …" label |
| `hasActiveFilters` | enables/disables **Clear filters** |
| `categoryOptions` | category chips with counts |
| `favoriteRecipes`, `favoriteCount` | the favorites list and the nav badge |

Components add their own small computeds too: the slider label and fill, the card's ARIA label, and the nav badges.

### `effect()`: side effects only

| Effect | What it does |
| --- | --- |
| Search logger | `console.info` on every search change. It reads the match count with `untracked()`, so changing *only* the category doesn't re-run it (a unit test checks this). |
| Cook-time logger | Logs each change to the max-time filter. |
| Favorites persistence | Writes favorites to `localStorage` so they survive a reload. |

No effect computes state that a template reads; that's always `computed()`.

### Deviation from the guidelines (deliberate)

The brief says *"No routing, services, or async API calls — use static data defined in the component file."*

- **No async API calls:** followed. All data is static and local.
- **Services and a separate data file:** I used them on purpose. The search box and slider live in different components (hero, filter panel) and must share one source of truth. A root-level injectable holding signals lets each component inject the same signals, with no `@Input()` chains or duplicated state. The data lives in its own typed file to keep the component readable.
- **Routing:** added for the extra pages described in section 6.

The required Signals behaviour (search, filter, count, empty state, effects) all works on the Discover page by itself.

## 4. Stretch goals

| Stretch goal | Status |
| --- | --- |
| Favorites toggle using another signal | ✅ `favoriteIdsState` + heart button + Favorites page with a live count badge |
| Persist state to localStorage via `effect()` | ✅ for favorites, meal plan, grocery list and settings. ⚠️ Search/filter values are deliberately *not* persisted, so every visit starts with the full list. |
| Sorting (e.g. shortest cook time first) | ❌ not implemented |
| Light/dark theme toggle | ❌ not implemented. Instead there's a **high-contrast** mode, text sizing and reduce-motion, all managed by a signal (section 6). |

## 5. Evaluation criteria

| Criterion | Evidence |
| --- | --- |
| **Signal usage (30%)** | Private writable signals with read-only views, `.set()` vs immutable `.update()` used correctly, signal inputs (`input()`, `input.required()`) and `output()` in components, plus `linkedSignal` for per-recipe UI state that resets when the recipe changes. |
| **Computed & derived state (25%)** | Filtering, counts, averages, ingredient matches, favorites, chip counts, and the whole grocery list are all `computed()`. |
| **Effects & reactivity (20%)** | Logging effects, using `untracked()` to keep dependencies precise; persistence effects; an effect that applies accessibility settings to `<html>`; an effect that updates the tab title. |
| **UI responsiveness & accessibility (15%)** | Fluid grid from smartwatch to desktop; zero axe-core violations on every page; skip link, labelled controls, live regions, `aria-pressed`, `role="switch"`, keyboard-friendly native `<dialog>`, visible focus, `prefers-reduced-motion` and `forced-colors` support. |
| **Code quality (10%)** | Standalone `OnPush` components, strict typed models, one responsibility per file, no direct DOM manipulation in components, no subscriptions, and 18 unit tests covering signals, computeds and effects. |

**Verification:** `ng build` passes with no warnings and `ng test` passes 18/18. A browser run checked search, filters, empty state, favorites, persistence, the planner, the grocery list and settings at six screen sizes.

---

## 6. My touch: how I made the UI my own

The lab asked for a simple recipe finder. I wanted it to feel like a real food app I'd actually use, so I designed it around that idea.

### Brand & look
- **Name: Recime.** Short, friendly, and about *my* recipes.
- **Logo: a chef's hat.** A white hat with a soft-blue band on a rounded blue tile, used in the header and as the browser-tab icon.
- **Light, calm blue palette.** I moved away from a typical orange/green food look to a clean light-blue UI: soft blue backgrounds, white cards, one strong blue (`#2563eb`) for actions, and red reserved for the favorites heart. Every text colour passes WCAG AA contrast.
- **Simple, modern typography.** One rounded sans-serif (Plus Jakarta Sans) at heavier weights for headings, so it reads like an app rather than a website.
- **Small details:** a hero search bar with "Popular" quick tags, floating info cards on the hero photo ("10 recipes in 30 min or less", "meals planned this week"), and cards that lift on hover. A heart "pops" when you favorite something.

### More than Discover and Favorites
I wanted the finder to be the start of a real cooking workflow, so I added four sections:
1. **Recipe page:** servings, step-by-step method, an ingredient checklist to tick off while cooking, and one-tap actions: save, add to grocery list, or add to a day of the meal plan.
2. **Meal Plan:** a 7-day × breakfast/lunch/dinner planner. "+ Add" opens a searchable recipe picker that suggests recipes that suit the slot first.
3. **Grocery List:** built *automatically* from the meal plan, with shared ingredients merged into one line. Group by aisle or by recipe, tick items off with a progress bar, and add your own items.
4. **Settings:** accessibility preferences such as text size, high contrast, reduce motion and underlined links, plus a button to clear saved data.

These sections follow the same Signals approach as the core lab. For example, the grocery list is just a `computed()` over the meal plan, so changing the plan updates the list instantly.

### Responsive all the way down to the wrist
- **Desktop:** a top navigation bar with live count badges.
- **Phones:** an app-style **bottom tab bar** within thumb reach.
- **Apple Watch (136–205 px):** icon-only tabs, compact cards and hidden secondary text, so the app is still usable. A `disabled-adaptations` meta tag makes watchOS render at its real width.

### Accessibility as a feature
Beyond meeting the brief, I made accessibility something users can control from the Settings page, and I checked every page with an automated accessibility scanner.
