import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Auth } from '../services/auth';

/**
 * Keeps /admin closed to visitors who aren't signed in: they are sent to the sign-in page,
 * which brings them back here afterwards.
 *
 * This is a convenience for the user, not the security. The real protection is the server,
 * which refuses every admin request without a valid token.
 */
export const adminGuard: CanActivateFn = (_route, state) => {
  if (inject(Auth).isSignedIn()) return true;
  return inject(Router).createUrlTree(['/admin/login'], { queryParams: { returnUrl: state.url } });
};