import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { Icon, IconName } from '../../components/icon/icon';
import { DEFAULT_SETTINGS, Settings, TextSize, Theme } from '../../models/app.model';

type ToggleKey = 'highContrast' | 'reduceMotion' | 'underlineLinks';

interface ToggleOption {
  readonly key: ToggleKey;
  readonly label: string;
  readonly description: string;
  readonly icon: IconName;
}

/** Theme + accessibility preferences. Emits a new, immutable settings object on every change. */
@Component({
  selector: 'app-settings-view',
  imports: [Icon],
  templateUrl: './settings-view.html',
  styleUrl: './settings-view.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsView {
  readonly settings = input<Settings>(DEFAULT_SETTINGS);
  readonly theme = input<Theme>('light');

  readonly settingsChange = output<Settings>();
  readonly themeChange = output<Theme>();
  readonly reset = output<void>();
  readonly clearData = output<void>();

  protected readonly clearMessage = signal('');

  protected readonly themes: ReadonlyArray<{ value: Theme; label: string; icon: IconName }> = [
    { value: 'light', label: 'Light', icon: 'sun' },
    { value: 'dark', label: 'Dark', icon: 'moon' },
  ];

  protected readonly textSizes: ReadonlyArray<{ value: TextSize; label: string; sample: string }> = [
    { value: 'default', label: 'Default', sample: '100%' },
    { value: 'large', label: 'Large', sample: '112%' },
    { value: 'x-large', label: 'Extra large', sample: '125%' },
  ];

  protected readonly toggles: readonly ToggleOption[] = [
    { key: 'highContrast', label: 'High contrast', description: 'Stronger text and borders for easier reading.', icon: 'contrast' },
    { key: 'reduceMotion', label: 'Reduce motion', description: 'Turns off animations and smooth scrolling.', icon: 'motion' },
    { key: 'underlineLinks', label: 'Underline links', description: 'Makes links easy to spot without relying on colour.', icon: 'link' },
  ];

  protected setTextSize(textSize: TextSize): void {
    this.settingsChange.emit({ ...this.settings(), textSize });
  }

  protected toggle(key: ToggleKey): void {
    this.settingsChange.emit({ ...this.settings(), [key]: !this.settings()[key] });
  }

  protected clearAll(): void {
    this.clearData.emit();
    this.clearMessage.set('Favorites, meal plan and grocery list cleared.');
  }
}
