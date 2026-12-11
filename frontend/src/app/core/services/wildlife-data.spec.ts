import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  MOCK_ANALYTICS,
  MOCK_DASHBOARD,
  MOCK_ENDANGERED,
  MOCK_FEATURED_SPECIES,
  MOCK_MAP,
  MOCK_SIGHTINGS,
} from '../../testing/mock_data';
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

  it('should GET sightings, turning numbers into query parameters', async () => {
    const result = firstValueFrom(service.getSightings({ speciesId: 3, page: 2, region: undefined }));
    const req = http.expectOne((r) => r.url === `${api}/sightings`);
    expect(req.request.params.get('speciesId')).toBe('3');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.has('region')).toBe(false);
    req.flush(MOCK_SIGHTINGS);
    expect((await result).total).toBe(14);
  });

  it('should POST a sighting as FormData', async () => {
    const body = new FormData();
    body.append('speciesId', '3');
    const result = firstValueFrom(service.createSighting(body));
    const req = http.expectOne(`${api}/sightings`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toBe(body);          // sent as-is: the browser sets the multipart header
    req.flush(MOCK_SIGHTINGS.items[0]);
    expect((await result).id).toBe(7);
  });

  it('should build full photo URLs', () => {
    expect(service.sightingImageUrl('sightings/images/abc.jpg')).toBe(`${api}/sightings/images/abc.jpg`);
  });

  it('should GET map points with only the filters that are set', async () => {
    const result = firstValueFrom(service.getMapPoints({ iucnStatus: 'CR', region: undefined }));
    const req = http.expectOne((r) => r.url === `${api}/sightings/map`);
    expect(req.request.params.get('iucnStatus')).toBe('CR');
    expect(req.request.params.has('region')).toBe(false);
    req.flush(MOCK_MAP);
    expect((await result).count).toBe(3);
  });

  it('should GET the analytics', async () => {
    const result = firstValueFrom(service.getAnalytics());
    http.expectOne(`${api}/analytics`).flush(MOCK_ANALYTICS);
    expect((await result).gbif?.cleanRecords).toBe(150);
  });

  it('should build full figure URLs for the R analysis', () => {
    expect(service.analyticsFigureUrl('trends.png')).toBe(`${api}/analytics/figures/trends.png`);
  });
});