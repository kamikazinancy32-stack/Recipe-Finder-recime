import { Recipe } from '../models/recipe.model';
import { findMatchedIngredients, matchesQuery, withinLimit } from './recipe-utils';

const recipe = (id: number, name: string, ingredients: string[]): Recipe => ({
  id,
  name,
  ingredients,
  prepTime: 10,
  cookTime: 30,
  description: '',
  image: '',
  category: 'Pasta',
  servings: 2,
  steps: [],
});

describe('pure helpers', () => {
  const a = recipe(1, 'Banana Bread', ['banana', 'flour']);
  const b = recipe(2, 'Apple Pie', ['apple', 'flour']);

  it('matches by name or ingredient', () => {
    expect(matchesQuery(a, 'bread')).toBe(true);
    expect(matchesQuery(a, 'flour')).toBe(true);
    expect(matchesQuery(a, 'apple')).toBe(false);
  });

  it('treats a null limit as "no limit"', () => {
    expect(withinLimit(90, null)).toBe(true);
    expect(withinLimit(15, 15)).toBe(true);
    expect(withinLimit(16, 15)).toBe(false);
  });

  it('reports the ingredient behind an ingredient-only match', () => {
    const matches = findMatchedIngredients([a, b], 'apple');
    expect(matches.get(2)).toBeUndefined(); // matched by name
    expect(findMatchedIngredients([a, b], 'flour').get(1)).toBe('flour');
  });
});
