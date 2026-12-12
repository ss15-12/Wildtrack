import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Auth } from '../services/auth';
import { adminGuard } from './admin-guard';

function runGuard(signedIn: boolean, url = '/admin') {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: Auth, useValue: { isSignedIn: () => signedIn } }],
  });
  return TestBed.runInInjectionContext(() =>
    adminGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
  );
}

describe('adminGuard', () => {
  it('should let a signed-in admin through', () => {
    expect(runGuard(true)).toBe(true);
  });

  it('should send visitors to the sign-in page, remembering where they were going', () => {
    const result = runGuard(false, '/admin?x=1') as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(result)).toBe('/admin/login?returnUrl=%2Fadmin%3Fx%3D1');
  });
});