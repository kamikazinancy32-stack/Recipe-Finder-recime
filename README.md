# Healthy Recipe Finder

**FEM15 lab: Angular Signals.** A recipe finder where users search by name or ingredient, filter by
maximum prep and cook time and see results update instantly. All app state is managed with Angular Signals
(`signal()`, `computed()`, `effect()`), with **no RxJS, no router, no services and no API calls**.

Built with **Angular 22** (standalone components, zoneless change detection, `OnPush`).

```bash
npm install
npm start        # http://localhost:4200
npm run build    # production build → dist/recipe-finder
npm test         # Vitest unit tests
```

### Project structure

```
src/app/
├── app.ts / app.html / app.css   ← ALL state, the Recipes page and the static recipe data
├── components/                   ← presentational pieces (inputs in, outputs out)
│   ├── site-header/  hero/  recipe-filters/  recipe-card/  empty-state/  site-footer/  icon/
├── views/                        ← the other pages, also presentational
│   ├── home/  about/  recipe-detail/
├── models/                       ← TypeScript interfaces & types
└── utils/                        ← pure helper functions (matching, time limits, storage)
```

---

## 1. Functional requirements: how each one is met

| Requirement | How it's met | Where |
| --- | --- | --- |
| Display a list of recipes from a static array | 20 typed recipe objects (name, description, ingredients, prep time, cook time, servings, image, steps), **defined in the component file**, held in a `signal()` and rendered as cards with `@for … track recipe.id`. | [app.ts](src/app/app.ts) |
| Search input that filters by name **or** ingredient | Each keystroke calls `setSearchQuery()`. `filteredRecipes` matches case-insensitively against the name *and* every ingredient. Cards matched only by ingredient show a "Contains garlic" label. | [recipe-filters.html](src/app/components/recipe-filters/recipe-filters.html) |
| Max cook/prep time filter | Two dropdowns, **Max Prep Time** and **Max Cook Time**, each backed by its own signal (`null` = no limit). | [recipe-filters.ts](src/app/components/recipe-filters/recipe-filters.ts) |
| Show the number of filtered recipes using `computed()` | `filteredCount = computed(() => this.filteredRecipes().length)`, shown as "Showing N of 20 recipes" in a live region. | [app.html](src/app/app.html) |
| Auto-update the list when search or filters change | The grid reads `filteredRecipes()` directly; there are no subscriptions and no manual refresh. | [app.html](src/app/app.html) |
| Placeholder message when no recipes match | `@if (filteredCount() > 0) … @else` shows **"No recipes found"** with a **Clear filters** button. | [app.html](src/app/app.html) |
| Log filter/search changes with `effect()` | One effect logs search changes, another logs prep/cook time changes. | [app.ts](src/app/app.ts) |

## 2. UI requirements

| Requirement | How it's met |
| --- | --- |
| Clean card layout with image, title and prep time | White rounded cards with the photo, a one-line title (long names end in "…"), a short description, servings / prep / cook times with icons, and a full-width **View Recipe** button. Cards in a row are equal height with buttons aligned at the bottom. |
| Responsive | Recipe grid: 1 column on mobile, 2 on tablet, 3 on desktop. The header collapses into a hamburger menu below 1024 px. Checked at 375 / 768 / 1440 px with no horizontal scrolling. |
| Hover/focus states | Buttons, nav links, cards, inputs, selects and social links all have hover styles and a visible `:focus-visible` ring. |
| Consistent colour scheme and typography | One set of design tokens in [styles.css](src/styles.css): cream background, white cards, dark-green headings and buttons, grey-green body text, orange/teal/lavender accents; Nunito headings and Nunito Sans body text. |

## 3. Technical guidelines

### ✅ `signal()` holds the recipes array, search query and filter values

```ts
private readonly recipesState     = signal<readonly Recipe[]>(RECIPES);
private readonly searchQueryState = signal(this.savedFilters.searchQuery);
private readonly maxPrepTimeState = signal<TimeLimit>(this.savedFilters.maxPrepTime);
private readonly maxCookTimeState = signal<TimeLimit>(this.savedFilters.maxCookTime);
private readonly activeViewState  = signal<View>('home'); // navigation (no router)
```

Writable signals are `private`; the template and tests read them through `.asReadonly()` views, and only
`App`'s methods change them.

### ✅ `computed()` derives the filtered list

```ts
readonly filteredRecipes = computed(() => {
  const query = this.normalizedQuery();
  const maxPrep = this.maxPrepTimeState();
  const maxCook = this.maxCookTimeState();
  return this.recipesState().filter((recipe) =>
    withinLimit(recipe.prepTime, maxPrep) &&
    withinLimit(recipe.cookTime, maxCook) &&
    matchesQuery(recipe, query));
});
readonly filteredCount = computed(() => this.filteredRecipes().length);
```

`matchedIngredients`, `hasActiveFilters`, `selectedRecipe` and the page title are also `computed()`.

### ✅ `effect()` for side effects only

| Effect | What it does |
| --- | --- |
| Search logger | `console.info` on every search change. It reads the match count with `untracked()`, so a time-filter change does **not** re-run it (unit-tested). |
| Time-filter logger | Logs every change to the prep/cook limits. |
| Filter persistence | Saves `{ searchQuery, maxPrepTime, maxCookTime }` to `localStorage` and restores them on the next visit. |
| Page title | Keeps the browser-tab title in sync with the current page. |

### ✅ No routing, no services, no async calls, static data in the component file

| Guideline | How it's followed |
| --- | --- |
| **No routing** | `@angular/router` is not installed. The Home, About, Recipes and recipe-detail pages are switched with `@switch (activeView())`. After each switch, focus moves to `<main>` for screen-reader users. |
| **No services** | `App` owns all state. Child components receive values through signal `input()`s and report actions through `output()`s. |
| **No async API calls** | Images are static URLs; there's no `HttpClient` and no `fetch`. |
| **Static data in the component file** | `const RECIPES` lives at the bottom of [app.ts](src/app/app.ts). Pure helpers are plain functions in `utils/`. |

## 4. Design

The UI follows the Healthy Recipe Finder design:

- **Header:** leaf logo + name, centred Home / About / Recipes links with a short orange underline on the active page, and a **Browse recipes** button. On tablet and mobile these move into a hamburger menu (Escape or choosing a link closes it).
- **Home:** hero with a peach highlight behind "Healthy", a large white-framed photo over a lavender curve, a three-up "What you'll get" section, "Built for real life" with an underlined "30 minutes", and a CTA box with faded fork/knife and squiggle decorations (all `aria-hidden`).
- **Recipes:** centred heading, filter row (two dropdowns + search), and the recipe grid.
- **Footer:** "Made with ❤️ and 🥑" and Instagram, Bluesky and TikTok links.

## 5. Accessibility

Semantic landmarks, a skip link, labelled controls, a live region for the result count, `aria-expanded` /
`aria-controls` on the menu button, `aria-current` on the active nav link, alt text on content images,
decorations hidden from assistive tech, visible focus rings, reduced-motion support and AA colour contrast.
