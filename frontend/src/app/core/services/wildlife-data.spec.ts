import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { WildlifeData } from './wildlife-data';

describe('WildlifeData', () => {
  let service: WildlifeData;

  beforeEach(() => {
    service = TestBed.inject(WildlifeData); // @Service() means no providers needed
  });

  it('should return summary stats flagged as demo data', async () => {
    const stats = await firstValueFrom(service.getSummary());
    expect(stats.isDemo).toBe(true);
    expect(stats.threatenedSpecies).toBeLessThanOrEqual(stats.totalSpecies);
  });

  it('should return three featured species, all threatened (CR, EN or VU)', async () => {
    const species = await firstValueFrom(service.getFeaturedSpecies());
    expect(species.length).toBe(3);
    species.forEach((s) => expect(['CR', 'EN', 'VU']).toContain(s.iucnStatus));
  });

  it('should return dashboard data whose status counts add up to total species', async () => {
    const d = await firstValueFrom(service.getDashboard());
    const statusTotal = d.statusCounts.reduce((sum, s) => sum + s.count, 0);
    expect(statusTotal).toBe(d.summary.totalSpecies);

    const threatened = d.statusCounts
      .filter((s) => ['CR', 'EN', 'VU'].includes(s.status))
      .reduce((sum, s) => sum + s.count, 0);
    expect(threatened).toBe(d.summary.threatenedSpecies);
  });
});