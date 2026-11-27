import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Stroke icon paths on a 24×24 grid. */
const ICONS = {
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  'chevron-down': 'm6 9 6 6 6-6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  x: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.5-3.4 3.2-5.5 6.5-5.5s6 2.1 6.5 5.5M16 4.3a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.7 2.6 3 5.2',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7.5V12l3 2',
  flame:
    'M12 21c3.9 0 6.5-2.6 6.5-6.3 0-3.4-2.3-5.6-3.6-7.4-.4 1.8-1.3 3-2.6 3.6.3-3.1-.9-5.9-3.6-7.9.2 3.2-1.6 5.1-3.1 7.1A7.2 7.2 0 0 0 5.5 14.7C5.5 18.4 8.1 21 12 21Z',
  leaf: 'M5 19c0-8 5.5-13.5 15-14-.4 9.6-6 15-14 15M5 19c2.5-4.5 6-7.5 10-9.5',
  bolt: 'M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  refresh: 'M3.5 12a8.5 8.5 0 1 0 2.8-6.3L3.5 8.5M3.5 3.5v5h5',
  'arrow-left': 'M19 12H5M11 6l-6 6 6 6',
  plate: 'M12 6a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM12 9.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM2.5 3v5a2 2 0 0 0 2 2v11M4.5 3v4M21.5 3c-1.5 1.5-2 3.5-2 6h2v12',
} as const;

export type IconName = keyof typeof ICONS;

/** Decorative inline SVG icon. Always hidden from assistive tech; label the parent control instead. */
@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true', class: 'icon' },
  template: `
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="strokeWidth()"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      width: 1.25em;
      height: 1.25em;
    }
    svg {
      width: 100%;
      height: 100%;
    }
  `,
})
export class Icon {
  readonly name = input.required<IconName>();
  readonly strokeWidth = input(1.9);

  protected readonly path = computed(() => ICONS[this.name()]);
}
