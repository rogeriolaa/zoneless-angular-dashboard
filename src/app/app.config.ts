import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Zoneless is the default since Angular 21, so this provider is
    // technically optional in a new app. It is spelled out here because
    // this project is about the migration: in an existing app, adding
    // this line (and removing zone.js from the polyfills) is the switch.
    provideZonelessChangeDetection(),
  ],
};
