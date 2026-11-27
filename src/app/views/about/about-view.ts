import { ChangeDetectionStrategy, Component, output } from '@angular/core';

/** About page: a short mission statement in the same style as the home page. */
@Component({
  selector: 'app-about-view',
  templateUrl: './about-view.html',
  styleUrl: './about-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutView {
  readonly browse = output<void>();
}
