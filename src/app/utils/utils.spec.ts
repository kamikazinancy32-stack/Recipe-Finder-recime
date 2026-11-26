import { Recipe } from '../models/recipe.model';
import { aisleFor } from './aisle';
import { buildGroceryItems, groupGroceryItems } from './planner-utils';
import { matchesQuery, sortRecipes } from './recipe-utils';

const recipe = (id: number, name: string, cookTime: number, ingredients: string[]): Recipe => ({
  id,
  name,
  cookTime,
  ingredients,
  description: '',
  image: '',
  category: 'Pasta',
  servings: 2,
  steps: [],
});

describe('pure helpers', () => {
  const a = recipe(1, 'Banana Bread', 60, ['banana', 'flour']);
  const b = recipe(2, 'Apple Pie', 45, ['apple', 'flour']);

  it('matches by name or ingredient', () => {
    expect(matchesQuery(a, 'bread')).toBe(true);
    expect(matchesQuery(a, 'flour')).toBe(true);
    expect(matchesQuery(a, 'apple')).toBe(false);
  });

  it('sorts into a new array', () => {
    const input = [a, b];
    expect(sortRecipes(input, 'time-asc').map((r) => r.id)).toEqual([2, 1]);
    expect(sortRecipes(input, 'name').map((r) => r.id)).toEqual([2, 1]);
    expect(input.map((r) => r.id)).toEqual([1, 2]);
  });

  it('merges shared grocery ingredients and groups by recipe', () => {
    const items = buildGroceryItems([a, b], ['Paper towels'], ['flour']);
    expect(items.filter((item) => item.name === 'flour')).toHaveLength(1);
    expect(items.find((item) => item.name === 'flour')?.checked).toBe(true);
    const groups = groupGroceryItems(items, [a, b], 'recipe');
    expect(groups.map((group) => group.label)).toEqual(['Banana Bread', 'Apple Pie', 'My items']);
  });

  it('sorts tricky ingredients into sensible aisles', () => {
    expect(aisleFor('coconut milk')).toBe('Pantry');
    expect(aisleFor('chicken stock')).toBe('Pantry');
    expect(aisleFor('butternut squash')).toBe('Produce');
    expect(aisleFor('heavy cream')).toBe('Dairy & Eggs');
  });
});
