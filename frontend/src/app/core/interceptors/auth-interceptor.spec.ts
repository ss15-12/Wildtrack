import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Auth } from '../services/auth';
import { authInterceptor } from './auth-interceptor';

const api = environment.apiUrl;

function setup(token: string | null) {
  const auth = { token: () => token, logout: vi.fn() };
  const router = { url: '/admin', navigate: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([authInterceptor])),
      provideHttpClientTesting(),
      { provide: Auth, useValue: auth },
      { provide: Router, useValue: router },
    ],
  });
  return { http: TestBed.inject(HttpClient), backend: TestBed.inject(HttpTestingController), auth, router };
}

describe('authInterceptor', () => {
  it('should add the token to admin requests', () => {
    const { http, backend } = setup('abc');
    http.get(`${api}/admin/sightings`).subscribe();
    expect(backend.expectOne(`${api}/admin/sightings`).request.headers.get('Authorization')).toBe('Bearer abc');
  });

  it('should add the token when checking the session', () => {
    const { http, backend } = setup('abc');
    http.get(`${api}/auth/me`).subscribe();
    expect(backend.expectOne(`${api}/auth/me`).request.headers.has('Authorization')).toBe(true);
  });

  it.each([`${api}/sightings`, `${api}/auth/login`, 'https://tile.openstreetmap.org/1/1/1.png'])(
    'should never send the token to %s',
    (url) => {
      const { http, backend } = setup('abc');
      http.get(url).subscribe();
      expect(backend.expectOne(url).request.headers.has('Authorization')).toBe(false);
    },
  );

  it('should sign out and open the sign-in page when the server says 401', async () => {
    const { http, backend, auth, router } = setup('expired');
    const result = firstValueFrom(http.get(`${api}/admin/sightings`)).catch((e) => e);
    backend.expectOne(`${api}/admin/sightings`).flush({ message: 'Please sign in' }, { status: 401, statusText: 'Unauthorized' });

    expect((await result).status).toBe(401);                 // the page still gets the error
    expect(auth.logout).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/admin/login'], { queryParams: { returnUrl: '/admin', expired: 1 } });
  });

  it('should leave other errors to the page', async () => {
    const { http, backend, auth } = setup('abc');
    const result = firstValueFrom(http.get(`${api}/admin/sightings`)).catch((e) => e);
    backend.expectOne(`${api}/admin/sightings`).flush({}, { status: 500, statusText: 'Server Error' });
    expect((await result).status).toBe(500);
    expect(auth.logout).not.toHaveBeenCalled();
  });
});