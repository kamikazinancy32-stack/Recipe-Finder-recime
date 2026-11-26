import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { APP_NAME, APP_TAGLINE } from '../../app.constants';
import { View } from '../../models/app.model';

@Component({
  selector: 'app-site-footer',
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  readonly navigate = output<View>();

  protected readonly appName = APP_NAME;
  protected readonly tagline = APP_TAGLINE;
  protected readonly year = new Date().getFullYear();
  protected readonly links: ReadonlyArray<{ view: View; label: string }> = [
    { view: 'discover', label: 'Discover' },
    { view: 'favorites', label: 'Favorites' },
    { view: 'meal-plan', label: 'Meal Plan' },
    { view: 'groceries', label: 'Groceries' },
    { view: 'settings', label: 'Accessibility settings' },
  ];
}
