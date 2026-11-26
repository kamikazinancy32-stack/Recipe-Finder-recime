import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';

/**
 * No router and no services: the lab guidelines ask for everything to live in
 * the component, so navigation is a signal inside App.
 */
export const appConfig: ApplicationConfig = {
  providers: [provideBrowserGlobalErrorListeners()],
};
