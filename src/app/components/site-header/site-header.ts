import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { APP_NAME } from '../../app.constants';
import { NavView, View } from '../../models/app.model';
import { Icon } from '../icon/icon';

/**
 * Site header: logo, Home / About / Recipes links and a "Browse recipes" button.
 * Below 1024px the links and button move into a hamburger menu.
 * Presentational: it receives the active page and emits where to go. The only
 * local state is whether the mobile menu is open.
 */
@Component({
  selector: 'app-site-header',
  imports: [Icon],
  templateUrl: './site-header.html',
  styleUrl: './site-header.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'closeMenu()' },
})
export class SiteHeader {
  readonly activeView = input.required<View>();
  readonly navigate = output<View>();

  protected readonly appName = APP_NAME;
  protected readonly menuOpen = signal(false);

  /** A single recipe page belongs to "Recipes" in the navigation. */
  protected readonly currentSection = computed<NavView>(() =>
    this.activeView() === 'recipe' ? 'recipes' : (this.activeView() as NavView),
  );

  protected readonly navItems: ReadonlyArray<{ view: NavView; label: string }> = [
    { view: 'home', label: 'Home' },
    { view: 'about', label: 'About' },
    { view: 'recipes', label: 'Recipes' },
  ];

  protected go(view: View): void {
    this.menuOpen.set(false);
    this.navigate.emit(view);
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}
