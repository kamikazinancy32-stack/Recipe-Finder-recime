import { Aisle } from '../models/planner.model';

/** Keyword rules, checked in order. The first aisle with a matching keyword wins. */
const AISLE_RULES: ReadonlyArray<readonly [Aisle, readonly string[]]> = [
  // Exceptions first: names that would otherwise hit a misleading keyword
  // ("coconut milk" → dairy, "chicken stock" → meat, "butternut squash" → dairy).
  ['Pantry', ['chickpea', 'passata', 'jam', 'coconut milk', 'stock', 'sun-dried', 'cocoa', 'gelatin']],
  ['Produce', ['butternut squash', 'sweet potato']],
  ['Herbs & Spices', ['basil', 'thyme', 'rosemary', 'oregano', 'dill', 'mint', 'parsley', 'saffron', 'garam masala', 'nutmeg', 'cinnamon', 'chilli flakes', 'curry paste', 'vanilla']],
  ['Meat & Seafood', ['chicken', 'beef', 'shrimp', 'prawn', 'salmon', 'chorizo']],
  ['Dairy & Eggs', ['cream', 'milk', 'butter', 'yogurt', 'parmesan', 'feta', 'eggs', 'buttermilk']],
  ['Bakery', ['brioche', 'bread']],
  ['Produce', ['tomato', 'spinach', 'garlic', 'onion', 'carrot', 'celery', 'lemon', 'lime', 'greens', 'lettuce', 'rocket', 'avocado', 'potato', 'cabbage', 'radish', 'banana', 'blueberr', 'strawberr', 'raspberr', 'pepper', 'zucchini', 'ginger', 'eggplant', 'chilli', 'squash', 'peas', 'beans', 'edamame', 'sweetcorn', 'olives']],
];

/** Groups an ingredient into a supermarket aisle using simple keyword matching. */
export function aisleFor(ingredient: string): Aisle {
  const name = ingredient.toLowerCase();
  for (const [aisle, keywords] of AISLE_RULES) {
    if (keywords.some((keyword) => name.includes(keyword))) {
      return aisle;
    }
  }
  return 'Pantry';
}

/** Order aisles appear in on the grocery list (roughly how a store is walked). */
export const AISLE_ORDER: readonly Aisle[] = [
  'Produce',
  'Herbs & Spices',
  'Meat & Seafood',
  'Dairy & Eggs',
  'Bakery',
  'Pantry',
  'Other',
];
