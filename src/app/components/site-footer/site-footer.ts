import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_NAME, APP_TAGLINE } from '../../app.constants';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink],
  templateUrl: './site-footer.html',
  styleUrl: './site-footer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteFooter {
  protected readonly appName = APP_NAME;
  protected readonly tagline = APP_TAGLINE;
  protected readonly year = new Date().getFullYear();
}
