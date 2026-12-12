import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Auth } from '../services/auth';

/** Requests that need the admin token. Nothing else gets it (map tiles, other sites, public API). */
function needsToken(url: string): boolean {
  const api = environment.apiUrl;
  return url.startsWith(`${api}/admin/`) || url === `${api}/auth/me`;
}

/**
 * Runs for every HttpClient request:
 *   1. adds "Authorization: Bearer <token>" to admin requests, so pages never handle tokens themselves;
 *   2. if the server answers 401 (token expired or revoked), signs out and goes to the sign-in page.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!needsToken(req.url)) return next(req);

  const auth = inject(Auth);
  const router = inject(Router);
  const token = auth.token();
  const request = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(request).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.logout();
        router.navigate(['/admin/login'], { queryParams: { returnUrl: router.url, expired: 1 } });
      }
      return throwError(() => error);         // the page still sees the error
    }),
  );
};