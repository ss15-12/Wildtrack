import { HttpErrorResponse } from '@angular/common/http';
import { Component, input, output } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { Sighting } from '../../core/models/sightings';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_FEATURED_SPECIES, MOCK_SIGHTINGS } from '../../testing/mock_data';
import { LocationPicker, PickedLocation } from '../../shared/components/location-picker/location-picker';
import { ReportSighting } from './report-sighting';

/** Stand-in for the Leaflet picker (Leaflet can't draw in the jsdom test environment) */
@Component({ selector: 'app-location-picker', template: '<button class="stub-pick" (click)="pick()">pick</button>' })
class StubLocationPicker {
  readonly latitude = input<number | null>(null);
  readonly longitude = input<number | null>(null);
  readonly precisionKm = input<number | null>(null);
  readonly picked = output<PickedLocation>();
  pick() {
    this.picked.emit({ latitude: -35.771, longitude: 137.215 });
  }
}

const HABITATS = { count: 2, items: [{ id: 5, name: 'Mountain', speciesCount: 1 }, { id: 6, name: 'Tropical forest', speciesCount: 1 }] };

async function setup(createSighting: (body: FormData) => Observable<Sighting>) {
  TestBed.configureTestingModule({
    imports: [ReportSighting],
    providers: [
      provideRouter([]),
      {
        provide: WildlifeData,
        useValue: {
          getSpecies: () => of({ count: 3, items: MOCK_FEATURED_SPECIES }),
          getHabitats: () => of(HABITATS),
          createSighting,
        },
      },
    ],
  });
  TestBed.overrideComponent(ReportSighting, { remove: { imports: [LocationPicker] }, add: { imports: [StubLocationPicker] } });
  await TestBed.compileComponents();
  const fixture = TestBed.createComponent(ReportSighting);
  await fixture.whenStable();
  return fixture;
}

/** Type into a field the way a user would, so Angular's form sees the change */
function fill(fixture: ComponentFixture<ReportSighting>, id: string, value: string) {
  const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
  el.value = value;
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input'));
}

async function fillValidForm(fixture: ComponentFixture<ReportSighting>) {
  fill(fixture, 'speciesId', '3');               // Snow leopard: region and habitat are pre-filled
  fill(fixture, 'locationName', 'Hemis, Ladakh');
  fill(fixture, 'latitude', '34.123');
  fill(fixture, 'longitude', '77.456');
  await fixture.whenStable();
}

function submit(fixture: ComponentFixture<ReportSighting>) {
  (fixture.nativeElement as HTMLElement).querySelector<HTMLFormElement>('form')!
    .dispatchEvent(new Event('submit'));
}

describe('ReportSighting', () => {
  beforeEach(() => vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined));

  it('should show errors and not submit when required fields are empty', async () => {
    const createSighting = vi.fn();
    const fixture = await setup(createSighting);
    submit(fixture);
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(createSighting).not.toHaveBeenCalled();
    expect(el.querySelector('#speciesId-error')?.textContent).toContain('Choose a species');
    expect(el.querySelector('#latitude-error')?.textContent).toContain('Enter a latitude');
    expect(el.querySelector('#speciesId')?.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement?.id).toBe('speciesId');      // focus moves to the first problem
  });

  it('should reject a future date and an out-of-range latitude', async () => {
    const fixture = await setup(vi.fn());
    fill(fixture, 'observedOn', '2999-01-01');
    fill(fixture, 'latitude', '95');
    submit(fixture);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('#observedOn-error')?.textContent).toContain('future');
    expect(el.querySelector('#latitude-error')?.textContent).toContain('between -90 and 90');
  });

  it('should pre-fill region and habitat from the chosen species', async () => {
    const fixture = await setup(vi.fn());
    fill(fixture, 'speciesId', '3');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector<HTMLSelectElement>('#region')!.value).toBe('Asia');
    expect(el.querySelector<HTMLSelectElement>('#habitatId')!.value).toBe('5');   // Mountain
    expect(el.querySelector('#coords-hint')?.textContent).toContain('about 50 km for this species');
  });

  it('should send the form as FormData and show the success panel', async () => {
    const createSighting = vi.fn((_body: FormData) => of(MOCK_SIGHTINGS.items[0]));
    const fixture = await setup(createSighting);
    await fillValidForm(fixture);
    submit(fixture);
    await fixture.whenStable();

    const body = createSighting.mock.calls[0][0];
    expect(body.get('speciesId')).toBe('3');
    expect(body.get('region')).toBe('Asia');
    expect(body.get('latitude')).toBe('34.123');
    expect(body.get('animalCount')).toBe('1');
    expect(body.has('description')).toBe(false);   // empty optional fields are left out
    expect((fixture.nativeElement as HTMLElement).querySelector('.success')?.textContent).toContain('waiting for review');
  });

  it("should show the server's field messages from a 422 response", async () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { error: 'Validation failed', message: 'Please correct the highlighted fields.', fields: { locationName: 'Too vague.' } },
    });
    const fixture = await setup(() => throwError(() => error));
    await fillValidForm(fixture);
    submit(fixture);
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.form-alert')?.textContent).toContain('Please correct');
    expect(el.querySelector('#locationName-error')?.textContent).toContain('Too vague.');

    fill(fixture, 'locationName', 'Hemis National Park, Ladakh');   // editing the field clears its server message
    await fixture.whenStable();
    expect(el.querySelector('#locationName-error')).toBeNull();
  });

  it('should explain when the server cannot be reached', async () => {
    const fixture = await setup(() => throwError(() => new HttpErrorResponse({ status: 0 })));
    await fillValidForm(fixture);
    submit(fixture);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.form-alert')?.textContent).toContain('server is running');
  });

  it('should refuse photos that are not images or are too large', async () => {
    const fixture = await setup(vi.fn());
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#image')!;
    const choose = async (file: File) => {
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await fixture.whenStable();
    };

    await choose(new File(['x'], 'notes.pdf', { type: 'application/pdf' }));
    expect((fixture.nativeElement as HTMLElement).querySelector('#image-error')?.textContent).toContain('JPEG, PNG or WebP');

    await choose(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'big.jpg', { type: 'image/jpeg' }));
    expect((fixture.nativeElement as HTMLElement).querySelector('#image-error')?.textContent).toContain('2 MB');
  });

  it('should open the map picker and fill the coordinates from a click', async () => {
    const fixture = await setup(vi.fn());
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-location-picker')).toBeNull();          // hidden until asked for

    const toggle = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes('Pick on map'))!;
    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    el.querySelector<HTMLButtonElement>('.stub-pick')!.click();
    await fixture.whenStable();
    expect(el.querySelector<HTMLInputElement>('#latitude')!.value).toBe('-35.771');
    expect(el.querySelector<HTMLInputElement>('#longitude')!.value).toBe('137.215');
  });
});