/** Screens of the single-page app. The active one is held in a signal (no router). */
export type View = 'discover' | 'recipe' | 'favorites' | 'meal-plan' | 'groceries' | 'settings';

export type Theme = 'light' | 'dark';

export type TextSize = 'default' | 'large' | 'x-large';

/** Accessibility and display preferences. */
export interface Settings {
  readonly textSize: TextSize;
  readonly highContrast: boolean;
  readonly reduceMotion: boolean;
  readonly underlineLinks: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  textSize: 'default',
  highContrast: false,
  reduceMotion: false,
  underlineLinks: false,
};
