import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminSession } from '../models/admin';
import { Auth, safeReturnUrl } from './auth';

const inOneHour = () => new Date(Date.now() + 3_600_000).toISOString();
const anHourAgo = () => new Date(Date.now() - 3_600_000).toISOString();

function setup(stored?: AdminSession) {
  sessionStorage.clear();
  if (stored) sessionStorage.setItem('wildtrack.adminSession', JSON.stringify(stored));
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  return { auth: TestBed.inject(Auth), http: TestBed.inject(HttpTestingController) };
}

describe('Auth', () => {
  afterEach(() => sessionStorage.clear());

  it('should start signed out', () => {
    const { auth } = setup();
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.token()).toBeNull();
  });

  it('should sign in and keep the session for this tab', async () => {
    const { auth, http } = setup();
    const result = firstValueFrom(auth.login('ranger', 'Correct-Horse-42'));
    const req = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'ranger', password: 'Correct-Horse-42' });
    req.flush({ token: 'abc', username: 'ranger', expiresAt: inOneHour() });
    await result;

    expect(auth.isSignedIn()).toBe(true);
    expect(auth.token()).toBe('abc');
    expect(auth.username()).toBe('ranger');
    expect(JSON.parse(sessionStorage.getItem('wildtrack.adminSession')!).token).toBe('abc');
  });

  it('should restore a stored session after a page reload', () => {
    const { auth } = setup({ token: 'kept', username: 'ranger', expiresAt: inOneHour() });
    expect(auth.token()).toBe('kept');
  });

  it('should treat an expired session as signed out', () => {
    const { auth } = setup({ token: 'old', username: 'ranger', expiresAt: anHourAgo() });
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.token()).toBeNull();
  });

  it('should forget everything on sign out', () => {
    const { auth } = setup({ token: 'kept', username: 'ranger', expiresAt: inOneHour() });
    auth.logout();
    expect(auth.isSignedIn()).toBe(false);
    expect(auth.username()).toBeNull();
    expect(sessionStorage.getItem('wildtrack.adminSession')).toBeNull();
  });

  it('should ignore a damaged stored value', () => {
    sessionStorage.setItem('wildtrack.adminSession', '{not json');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    expect(TestBed.inject(Auth).isSignedIn()).toBe(false);
  });
});

describe('safeReturnUrl', () => {
  it('should allow admin pages only', () => {
    expect(safeReturnUrl('/admin')).toBe('/admin');
    expect(safeReturnUrl('/admin?tab=2')).toBe('/admin?tab=2');
  });

  it.each([undefined, '', '/', '/dashboard', 'https://evil.example', '//evil.example/admin', '/administrator', '/admin/login'])(
    'should send %s to /admin instead',
    (url) => expect(safeReturnUrl(url)).toBe('/admin'),
  );
});