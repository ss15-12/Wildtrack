import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AdminApi } from './admin-api';

describe('AdminApi', () => {
  let api: AdminApi;
  let http: HttpTestingController;
  const base = `${environment.apiUrl}/admin`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AdminApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should list sightings by status and page', () => {
    api.listSightings('rejected', 2).subscribe();
    const req = http.expectOne((r) => r.url === `${base}/sightings`);
    expect(req.request.params.get('status')).toBe('rejected');
    expect(req.request.params.get('page')).toBe('2');
  });

  it('should PATCH a decision with an optional note', () => {
    api.review(7, 'approved', 'Looks right').subscribe();
    api.review(8, 'rejected').subscribe();
    const first = http.expectOne(`${base}/sightings/7`);
    expect(first.request.method).toBe('PATCH');
    expect(first.request.body).toEqual({ status: 'approved', note: 'Looks right' });
    expect(http.expectOne(`${base}/sightings/8`).request.body).toEqual({ status: 'rejected', note: null });
  });
});