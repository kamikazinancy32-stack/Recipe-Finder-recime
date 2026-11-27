/** Pages of the single-page app. The active one is held in a signal (no router). */
export type View = 'home' | 'about' | 'recipes' | 'recipe';

/** Pages that appear in the main navigation. */
export type NavView = Exclude<View, 'recipe'>;
