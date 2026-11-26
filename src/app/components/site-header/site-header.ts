import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { APP_NAME } from '../../app.constants';
import { Theme, View } from '../../models/app.model';
import { Icon, IconName } from '../icon/icon';

interface NavItem {
  readonly view: View;
  readonly label: string;
  readonly shortLabel: string;
  readonly icon: IconName;
  /** Count shown as a badge (0 hides it). */
  readonly badge: number;
  readonly badgeLabel: string;
}

/**
 * Top bar on wide screens; on phones and watches the same buttons move into a
 * fixed bottom tab bar. Presentational: it receives state and emits intents.
 */
@Component({
  selector: 'app-site-header',
  imports: [Icon],
  templateUrl: './site-header.html',
  styleUrl: './site-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteHeader {
  readonly activeView = input.required<View>();
  readonly favoriteCount = input(0);
  readonly plannedMealCount = input(0);
  readonly groceryRemaining = input(0);
  readonly theme = input<Theme>('light');

  readonly navigate = output<View>();
  readonly themeToggle = output<void>();

  protected readonly appName = APP_NAME;

  /** The recipe page belongs to "Discover" in the navigation. */
  protected readonly currentSection = computed<View>(() =>
    this.activeView() === 'recipe' ? 'discover' : this.activeView(),
  );

  protected readonly themeLabel = computed(() =>
    this.theme() === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
  );

  protected readonly navItems = computed<readonly NavItem[]>(() => [
    { view: 'discover', label: 'Discover', shortLabel: 'Discover', icon: 'compass', badge: 0, badgeLabel: '' },
    {
      view: 'favorites',
      label: 'Favorites',
      shortLabel: 'Saved',
      icon: 'heart',
      badge: this.favoriteCount(),
      badgeLabel: 'saved',
    },
    {
      view: 'meal-plan',
      label: 'Meal Plan',
      shortLabel: 'Plan',
      icon: 'calendar',
      badge: this.plannedMealCount(),
      badgeLabel: 'meals planned',
    },
    {
      view: 'groceries',
      label: 'Groceries',
      shortLabel: 'List',
      icon: 'cart',
      badge: this.groceryRemaining(),
      badgeLabel: 'items to buy',
    },
    { view: 'settings', label: 'Settings', shortLabel: 'Settings', icon: 'settings', badge: 0, badgeLabel: '' },
  ]);
}
