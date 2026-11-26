import { TestBed } from '@angular/core/testing';
import { aisleFor } from '../utils/aisle';
import { GroceryStore } from './grocery-store';
import { MEAL_PLAN_STORAGE_KEY, MealPlanStore } from './meal-plan-store';
import { SettingsStore } from './settings-store';

describe('MealPlanStore & GroceryStore', () => {
  let plan: MealPlanStore;
  let groceries: GroceryStore;

  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(console, 'info').mockImplementation(() => undefined);
    TestBed.configureTestingModule({});
    plan = TestBed.inject(MealPlanStore);
    groceries = TestBed.inject(GroceryStore);
  });

  afterEach(() => vi.restoreAllMocks());

  it('assigns recipes to slots and replaces an occupied slot', () => {
    plan.assign('Mon', 'Dinner', 1);
    plan.assign('Mon', 'Dinner', 4);
    plan.assign('Tue', 'Breakfast', 7);

    expect(plan.plannedMealCount()).toBe(2);
    const monday = plan.week()[0];
    expect(monday.meals.find((meal) => meal.slot === 'Dinner')?.recipe?.id).toBe(4);
    expect(monday.totalCookTime).toBe(75);
    expect(plan.weeklyCookTime()).toBe(100);
  });

  it('removes a meal and persists the plan through an effect', () => {
    plan.assign('Wed', 'Lunch', 5);
    plan.remove('Wed', 'Lunch');
    plan.assign('Fri', 'Dinner', 12);
    TestBed.tick();
    expect(JSON.parse(localStorage.getItem(MEAL_PLAN_STORAGE_KEY) ?? '[]')).toEqual([
      { day: 'Fri', slot: 'Dinner', recipeId: 12 },
    ]);
  });

  it('builds the grocery list from the meal plan and merges shared ingredients', () => {
    plan.assign('Mon', 'Dinner', 2); // pesto farfalle: garlic, parmesan…
    plan.assign('Tue', 'Dinner', 3); // shrimp spaghetti: garlic…
    plan.assign('Wed', 'Dinner', 2); // same recipe twice: counted once

    expect(groceries.sourceRecipes().map((recipe) => recipe.id)).toEqual([2, 3]);
    const garlic = groceries.items().filter((item) => item.name === 'garlic');
    expect(garlic).toHaveLength(1);
    expect(garlic[0].recipes).toEqual(['Basil Pesto Farfalle', 'Garlic Shrimp Spaghetti']);
  });

  it('tracks checked items, custom items and progress', () => {
    groceries.addRecipe(19);
    const total = groceries.totalCount();
    expect(total).toBe(7);

    expect(groceries.addCustomItem(' Paper towels ')).toBe(true);
    expect(groceries.addCustomItem('paper towels')).toBe(false);
    expect(groceries.totalCount()).toBe(total + 1);

    groceries.toggleChecked('strawberries');
    expect(groceries.checkedCount()).toBe(1);
    expect(groceries.remainingCount()).toBe(total);
    expect(groceries.progress()).toBe(13);

    groceries.grouping.set('recipe');
    expect(groceries.groups().map((group) => group.label)).toEqual(['Strawberry Vanilla Panna Cotta', 'My items']);
  });

  it('sorts tricky ingredients into sensible aisles', () => {
    expect(aisleFor('coconut milk')).toBe('Pantry');
    expect(aisleFor('chicken stock')).toBe('Pantry');
    expect(aisleFor('butternut squash')).toBe('Produce');
    expect(aisleFor('heavy cream')).toBe('Dairy & Eggs');
    expect(aisleFor('salmon')).toBe('Meat & Seafood');
  });
});

describe('SettingsStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('applies preferences to <html> through an effect', () => {
    const settings = TestBed.inject(SettingsStore);
    settings.update('textSize', 'x-large');
    settings.update('highContrast', true);
    TestBed.tick();

    const root = document.documentElement;
    expect(root.dataset['textSize']).toBe('x-large');
    expect(root.dataset['contrast']).toBe('high');

    settings.reset();
    TestBed.tick();
    expect(root.dataset['textSize']).toBe('default');
  });
});
