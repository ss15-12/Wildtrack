import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { MOCK_DASHBOARD, MOCK_ENDANGERED, MOCK_FEATURED_SPECIES } from '../../testing/mock_data';
import { WildlifeData } from './wildlife-data';

describe('WildlifeData', () => {
  let service: WildlifeData;
  let http: HttpTestingController;
  const api = environment.apiUrl;

  beforeEach(() => {
    TestBed.configureTestingModule({
      // provideHttpClientTesting() swaps the real network for a fake we control
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(WildlifeData);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify()); // fails if a test left an unexpected request unanswered

  it('should GET the dashboard', async () => {
    const result = firstValueFrom(service.getDashboard());
    http.expectOne(`${api}/dashboard`).flush(MOCK_DASHBOARD); // answer the request
    expect((await result).summary.totalSpecies).toBe(40);
  });

  it('should extract the summary from the dashboard response', async () => {
    const result = firstValueFrom(service.getSummary());
    http.expectOne(`${api}/dashboard`).flush(MOCK_DASHBOARD);
    expect((await result).threatenedSpecies).toBe(33);
  });

  it('should unwrap featured species from the list response', async () => {
    const result = firstValueFrom(service.getFeaturedSpecies());
    http
      .expectOne(`${api}/species/featured`)
      .flush({ count: MOCK_FEATURED_SPECIES.length, items: MOCK_FEATURED_SPECIES });
    expect((await result).length).toBe(3);
  });

  it('should send only the filters that have values', () => {
    service.getSpecies({ search: 'tiger', status: 'EN', habitat: '' }).subscribe();
    const request = http.expectOne((req) => req.url === `${api}/species`);
    expect(request.request.params.get('search')).toBe('tiger');
    expect(request.request.params.get('status')).toBe('EN');
    expect(request.request.params.has('habitat')).toBe(false);
    request.flush({ count: 0, items: [] });
  });

  it('should GET one species by id', async () => {
    const result = firstValueFrom(service.getSpeciesById(3));
    http.expectOne(`${api}/species/3`).flush(MOCK_FEATURED_SPECIES[2]);
    expect((await result).commonName).toBe('Snow leopard');
  });

  it('should GET the habitats list', async () => {
    const result = firstValueFrom(service.getHabitats());
    http.expectOne(`${api}/habitats`).flush({ count: 1, items: [{ id: 1, name: 'Mountain', speciesCount: 2 }] });
    expect((await result).items[0].name).toBe('Mountain');
  });

  it('should GET endangered species, sending only the filters that are set', async () => {
    const result = firstValueFrom(service.getEndangered({ status: 'CR', trend: undefined, threat: 'Habitat loss' }));
    const req = http.expectOne((r) => r.url === `${api}/endangered`);
    expect(req.request.params.get('status')).toBe('CR');
    expect(req.request.params.get('threat')).toBe('Habitat loss');
    expect(req.request.params.has('trend')).toBe(false);
    req.flush(MOCK_ENDANGERED);
    expect((await result).count).toBe(2);
  });
});