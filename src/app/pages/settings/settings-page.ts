import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Icon, IconName } from '../../components/icon/icon';
import { GroceryStore } from '../../services/grocery-store';
import { MealPlanStore } from '../../services/meal-plan-store';
import { RecipeStore } from '../../services/recipe-store';
import { Settings, SettingsStore, TextSize } from '../../services/settings-store';

type ToggleKey = 'highContrast' | 'reduceMotion' | 'underlineLinks';

interface ToggleOption {
  readonly key: ToggleKey;
  readonly label: string;
  readonly description: string;
  readonly icon: IconName;
}

@Component({
  selector: 'app-settings-page',
  imports: [Icon],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPage {
  protected readonly settings = inject(SettingsStore);
  private readonly recipes = inject(RecipeStore);
  private readonly mealPlan = inject(MealPlanStore);
  private readonly groceries = inject(GroceryStore);

  protected readonly resetMessage = signal('');

  protected readonly textSizes: ReadonlyArray<{ value: TextSize; label: string; sample: string }> = [
    { value: 'default', label: 'Default', sample: '100%' },
    { value: 'large', label: 'Large', sample: '112%' },
    { value: 'x-large', label: 'Extra large', sample: '125%' },
  ];

  protected readonly toggles: readonly ToggleOption[] = [
    {
      key: 'highContrast',
      label: 'High contrast',
      description: 'Darker text and stronger borders for easier reading.',
      icon: 'contrast',
    },
    {
      key: 'reduceMotion',
      label: 'Reduce motion',
      description: 'Turns off animations and smooth scrolling.',
      icon: 'motion',
    },
    {
      key: 'underlineLinks',
      label: 'Underline links',
      description: 'Makes links easy to spot without relying on colour.',
      icon: 'link',
    },
  ];

  protected setTextSize(size: TextSize): void {
    this.settings.update('textSize', size);
  }

  protected toggle(key: ToggleKey): void {
    this.settings.update(key, !this.settings.settings()[key]);
  }

  protected isOn(key: keyof Settings): boolean {
    return this.settings.settings()[key] === true;
  }

  /** Clears favourites, the meal plan and the grocery list (preferences are kept). */
  protected clearAppData(): void {
    this.recipes.clearFavorites();
    this.mealPlan.clear();
    this.groceries.clear();
    this.resetMessage.set('Favorites, meal plan and grocery list cleared.');
  }
}
