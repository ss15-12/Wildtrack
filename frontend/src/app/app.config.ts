import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Route `data` values are passed straight into component inputs
      withComponentInputBinding(),
      // Each new page starts at the top instead of keeping the old scroll position
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
    ),
  ],
};