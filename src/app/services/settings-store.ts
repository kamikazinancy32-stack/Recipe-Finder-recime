import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { loadFromStorage, saveToStorage } from '../utils/storage';

export type TextSize = 'default' | 'large' | 'x-large';

export interface Settings {
  readonly textSize: TextSize;
  readonly highContrast: boolean;
  readonly reduceMotion: boolean;
  readonly underlineLinks: boolean;
}

export const SETTINGS_STORAGE_KEY = 'recime:settings';

export const DEFAULT_SETTINGS: Settings = {
  textSize: 'default',
  highContrast: false,
  reduceMotion: false,
  underlineLinks: false,
};

const isSettings = (value: unknown): value is Settings => {
  const candidate = value as Partial<Settings> | null;
  return (
    typeof candidate === 'object' &&
    candidate !== null &&
    ['default', 'large', 'x-large'].includes(candidate.textSize as string) &&
    typeof candidate.highContrast === 'boolean' &&
    typeof candidate.reduceMotion === 'boolean' &&
    typeof candidate.underlineLinks === 'boolean'
  );
};

/** Accessibility and display preferences, applied to the <html> element. */
@Injectable({ providedIn: 'root' })
export class SettingsStore {
  private readonly document = inject(DOCUMENT);

  private readonly settingsState = signal<Settings>(
    loadFromStorage(SETTINGS_STORAGE_KEY, DEFAULT_SETTINGS, isSettings),
  );

  readonly settings = this.settingsState.asReadonly();

  constructor() {
    // Syncs preferences to the outside world (DOM attributes + storage). This is
    // the job effects are for: the value is not derived state for the template.
    effect(() => {
      const { textSize, highContrast, reduceMotion, underlineLinks } = this.settingsState();
      const root = this.document.documentElement;
      root.dataset['textSize'] = textSize;
      root.dataset['contrast'] = highContrast ? 'high' : 'normal';
      root.dataset['motion'] = reduceMotion ? 'reduce' : 'normal';
      root.dataset['links'] = underlineLinks ? 'underline' : 'normal';
      saveToStorage(SETTINGS_STORAGE_KEY, this.settingsState());
    });
  }

  /** Changes one preference immutably. */
  update<K extends keyof Settings>(key: K, value: Settings[K]): void {
    this.settingsState.update((settings) => ({ ...settings, [key]: value }));
  }

  reset(): void {
    this.settingsState.set(DEFAULT_SETTINGS);
  }
}
