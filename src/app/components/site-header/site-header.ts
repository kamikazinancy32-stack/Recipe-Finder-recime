import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { APP_NAME } from '../../app.constants';
import { GroceryStore } from '../../services/grocery-store';
import { MealPlanStore } from '../../services/meal-plan-store';
import { RecipeStore } from '../../services/recipe-store';
import { Icon, IconName } from '../icon/icon';

interface NavItem {
  readonly path: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: IconName;
  readonly exact: boolean;
  /** Count shown as a badge (0 hides it). */
  readonly badge: number;
  readonly badgeLabel: string;
}

/**
 * Top bar on wide screens; on phones and watches the same links move into a
 * fixed bottom tab bar, which is easier to reach with a thumb.
 */
@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './site-header.html',
  styleUrl: './site-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeader {
  private readonly recipes = inject(RecipeStore);
  private readonly mealPlan = inject(MealPlanStore);
  private readonly groceries = inject(GroceryStore);

  protected readonly appName = APP_NAME;

  /** Navigation items with live badge counts; recomputed only when a count changes. */
  protected readonly navItems = computed<readonly NavItem[]>(() => [
    { path: '/', label: 'Discover', shortLabel: 'Discover', icon: 'compass', exact: true, badge: 0, badgeLabel: '' },
    {
      path: '/favorites',
      label: 'Favorites',
      shortLabel: 'Saved',
      icon: 'heart',
      exact: false,
      badge: this.recipes.favoriteCount(),
      badgeLabel: 'saved',
    },
    {
      path: '/meal-plan',
      label: 'Meal Plan',
      shortLabel: 'Plan',
      icon: 'calendar',
      exact: false,
      badge: this.mealPlan.plannedMealCount(),
      badgeLabel: 'meals planned',
    },
    {
      path: '/groceries',
      label: 'Groceries',
      shortLabel: 'List',
      icon: 'cart',
      exact: false,
      badge: this.groceries.remainingCount(),
      badgeLabel: 'items to buy',
    },
    { path: '/settings', label: 'Settings', shortLabel: 'Settings', icon: 'settings', exact: false, badge: 0, badgeLabel: '' },
  ]);
}
