import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SiteFooter } from './components/site-footer/site-footer';
import { SiteHeader } from './components/site-header/site-header';
import { SettingsStore } from './services/settings-store';

/** Application shell: skip link, header (with mobile tab bar), routed page and footer. */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#main-content" (click)="skipToMain($event)">Skip to main content</a>
    <app-site-header />
    <main id="main-content" #main tabindex="-1">
      <router-outlet />
    </main>
    <app-site-footer />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      /* Leaves room for the fixed bottom tab bar on small screens. */
      padding-bottom: var(--tabbar-h);
    }
    main {
      flex: 1;
      min-width: 0;
    }
    main:focus {
      outline: none;
    }
  `,
})
export class App {
  /** Created at startup so saved accessibility preferences apply before first paint. */
  private readonly settings = inject(SettingsStore);
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  /**
   * Moves keyboard focus to the main region. A plain "#fragment" link would resolve
   * against <base href="/"> and reload the home page when used from another route.
   */
  protected skipToMain(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }
}
