import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Icon } from '../../components/icon/icon';
import { GroceryGrouping, GroceryStore } from '../../services/grocery-store';
import { MealPlanStore } from '../../services/meal-plan-store';

@Component({
  selector: 'app-groceries-page',
  imports: [RouterLink, Icon, EmptyState],
  templateUrl: './groceries-page.html',
  styleUrl: './groceries-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroceriesPage {
  protected readonly groceries = inject(GroceryStore);
  protected readonly mealPlan = inject(MealPlanStore);

  /** Text in the "add an item" box. */
  protected readonly newItem = signal('');
  /** Feedback for the add form, announced to screen readers. */
  protected readonly formMessage = signal('');

  protected readonly groupings: ReadonlyArray<{ value: GroceryGrouping; label: string }> = [
    { value: 'aisle', label: 'By aisle' },
    { value: 'recipe', label: 'By recipe' },
  ];

  protected onNewItemInput(event: Event): void {
    this.newItem.set((event.target as HTMLInputElement).value);
    this.formMessage.set('');
  }

  protected addItem(event: Event): void {
    event.preventDefault();
    const name = this.newItem().trim();
    if (this.groceries.addCustomItem(name)) {
      this.formMessage.set(`Added ${name}.`);
      this.newItem.set('');
    } else {
      this.formMessage.set(name ? `${name} is already on your list.` : 'Type an item name first.');
    }
  }
}
