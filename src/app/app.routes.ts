import { Routes } from '@angular/router';
import { APP_NAME } from './app.constants';

export const routes: Routes = [
  {
    path: '',
    title: `Discover · ${APP_NAME}`,
    loadComponent: () => import('./pages/discover/discover-page').then((m) => m.DiscoverPage),
  },
  {
    path: 'recipes/:id',
    title: `Recipe · ${APP_NAME}`,
    loadComponent: () => import('./pages/recipe-detail/recipe-detail-page').then((m) => m.RecipeDetailPage),
  },
  {
    path: 'favorites',
    title: `Favorites · ${APP_NAME}`,
    loadComponent: () => import('./pages/favorites/favorites-page').then((m) => m.FavoritesPage),
  },
  {
    path: 'meal-plan',
    title: `Meal Plan · ${APP_NAME}`,
    loadComponent: () => import('./pages/meal-plan/meal-plan-page').then((m) => m.MealPlanPage),
  },
  {
    path: 'groceries',
    title: `Grocery List · ${APP_NAME}`,
    loadComponent: () => import('./pages/groceries/groceries-page').then((m) => m.GroceriesPage),
  },
  {
    path: 'settings',
    title: `Settings · ${APP_NAME}`,
    loadComponent: () => import('./pages/settings/settings-page').then((m) => m.SettingsPage),
  },
  { path: '**', redirectTo: '' },
];
