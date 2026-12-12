import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor } from './core/interceptors/auth-interceptor';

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
    // Makes HttpClient available everywhere; withFetch() uses the browser's modern fetch API.
    // The interceptor adds the admin token to admin requests (Day 12).
    provideHttpClient(withFetch(), withInterceptors([authInterceptor])),
  ],
};