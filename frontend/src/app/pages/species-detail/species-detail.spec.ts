import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_ENDANGERED, MOCK_FEATURED_SPECIES } from '../../testing/mock_data';
import { SpeciesDetail } from './species-detail';

const SNOW_LEOPARD = MOCK_FEATURED_SPECIES[2]; // VU, habitat 'Mountain'
const ORANGUTAN = MOCK_FEATURED_SPECIES[0];    // CR

async function setup(id: string, fake: Partial<WildlifeData>): Promise<ComponentFixture<SpeciesDetail>> {
  await TestBed.configureTestingModule({
    imports: [SpeciesDetail],
    providers: [provideRouter([]), { provide: WildlifeData, useValue: fake }],
  }).compileComponents();
  const fixture = TestBed.createComponent(SpeciesDetail);
  fixture.componentRef.setInput('id', id); // what the router does for /species/:id
  await fixture.whenStable();
  return fixture;
}

describe('SpeciesDetail', () => {
  it('should show the species name, facts and status', async () => {
    const fixture = await setup('3', {
      getSpeciesById: () => of(SNOW_LEOPARD),
      getSpecies: () => of({ count: 1, items: [SNOW_LEOPARD] }),
    });
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Snow leopard');
    expect(el.querySelector('.facts')?.textContent).toContain('Mountain');
    expect(el.querySelector('.status-panel')?.textContent).toContain('Vulnerable');
    expect(el.querySelector('.scale__step--current')?.textContent?.trim()).toBe('VU');
    expect(TestBed.inject(Title).getTitle()).toBe('Snow leopard · WildTrack');
  });

  it('should explain when a species is threatened', async () => {
    const fixture = await setup('1', {
      getSpeciesById: () => of(ORANGUTAN),
      getSpecies: () => of({ count: 1, items: [ORANGUTAN] }),
    });
    const note = (fixture.nativeElement as HTMLElement).querySelector('.status-panel__note--threatened');
    expect(note?.textContent).toContain('threatened');
  });

  it('should list related species from the same habitat, excluding itself', async () => {
    const neighbour = { ...ORANGUTAN, id: 99, commonName: 'Mountain neighbour', habitat: 'Mountain' };
    const getSpecies = vi.fn(() => of({ count: 2, items: [SNOW_LEOPARD, neighbour] }));
    const fixture = await setup('3', { getSpeciesById: () => of(SNOW_LEOPARD), getSpecies });

    expect(getSpecies).toHaveBeenCalledWith({ habitat: 'Mountain' });
    const related = (fixture.nativeElement as HTMLElement).querySelectorAll('.related app-species-card');
    expect(related.length).toBe(1);
    expect(related[0].textContent).toContain('Mountain neighbour');
  });

  it('should show "not found" when the API returns 404', async () => {
    const fixture = await setup('999', {
      getSpeciesById: () => throwError(() => new HttpErrorResponse({ status: 404 })),
      getSpecies: () => of({ count: 0, items: [] }),
    });
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Species not found');
  });

  it('should show "not found" for a malformed id without calling the API', async () => {
    const getSpeciesById = vi.fn();
    const fixture = await setup('abc', { getSpeciesById, getSpecies: vi.fn() });
    expect(getSpeciesById).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toContain('Species not found');
  });

  it('should show threats and actions for a threatened species, and nothing for others', async () => {
    const withProfile = { ...SNOW_LEOPARD, conservation: MOCK_ENDANGERED.items[0].conservation };
    let fixture = await setup('3', { getSpeciesById: () => of(withProfile), getSpecies: () => of({ count: 0, items: [] }) });
    let el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#conservation-heading')?.textContent).toContain('Threats and conservation');
    expect(el.querySelector('app-trend-indicator')?.textContent).toContain('Decreasing');
    expect(el.querySelector('.info__actions')?.textContent).toContain('Protect forest');

    TestBed.resetTestingModule();
    fixture = await setup('3', { getSpeciesById: () => of({ ...SNOW_LEOPARD, conservation: null }), getSpecies: () => of({ count: 0, items: [] }) });
    el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#conservation-heading')).toBeNull();
  });

  it('should show the generic error panel for other failures', async () => {
    const fixture = await setup('3', {
      getSpeciesById: () => throwError(() => new HttpErrorResponse({ status: 500 })),
      getSpecies: vi.fn(),
    });
    expect((fixture.nativeElement as HTMLElement).querySelector('app-error-state')).toBeTruthy();
  });
});