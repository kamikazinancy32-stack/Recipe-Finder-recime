import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { EmptyState } from '../../components/empty-state/empty-state';
import { Icon } from '../../components/icon/icon';
import { GroceryGroup, GroceryItem } from '../../models/planner.model';
import { GroceryGrouping, normalizeItemName } from '../../utils/planner-utils';

/** Grocery list screen. The computed list comes in as inputs; user actions go out as outputs. */
@Component({
  selector: 'app-groceries-view',
  imports: [Icon, EmptyState],
  templateUrl: './groceries-view.html',
  styleUrl: './groceries-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GroceriesView {
  readonly groups = input<readonly GroceryGroup[]>([]);
  readonly items = input<readonly GroceryItem[]>([]);
  readonly totalCount = input(0);
  readonly checkedCount = input(0);
  readonly remainingCount = input(0);
  readonly progress = input(0);
  readonly recipeCount = input(0);
  readonly grouping = input<GroceryGrouping>('aisle');

  readonly toggleChecked = output<string>();
  readonly uncheckAll = output<void>();
  readonly clearExtras = output<void>();
  readonly groupingChange = output<GroceryGrouping>();
  readonly addItem = output<string>();
  readonly removeItem = output<string>();
  readonly planMeals = output<void>();
  readonly browse = output<void>();

  /** Text in the "add an item" box (local UI state). */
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

  protected submitItem(event: Event): void {
    event.preventDefault();
    const name = this.newItem().trim();
    const duplicate = this.items().some(
      (item) => item.custom && normalizeItemName(item.name) === normalizeItemName(name),
    );
    if (!name) {
      this.formMessage.set('Type an item name first.');
    } else if (duplicate) {
      this.formMessage.set(`${name} is already on your list.`);
    } else {
      this.addItem.emit(name);
      this.formMessage.set(`Added ${name}.`);
      this.newItem.set('');
    }
  }
}
