import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, signal } from '@angular/core';
import { rxResource, takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map } from 'rxjs';
import {
  SIGHTING_REGIONS, Sighting, SightingRegion, ValidationErrorResponse, locationPrecisionKm,
} from '../../core/models/sightings';
import { WildlifeData } from '../../core/services/wildlife-data';
import { DemoNotice } from '../../shared/components/demo-notice/demo-notice';
import { LocationPicker, PickedLocation } from '../../shared/components/location-picker/location-picker';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Today in the user's own timezone, as YYYY-MM-DD (what <input type="date"> uses) */
function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/* ---------- Custom validators: return null when valid, or an error object ---------- */
function notInFuture(control: AbstractControl): ValidationErrors | null {
  return control.value && control.value > todayIso() ? { future: true } : null;
}
function notBefore1950(control: AbstractControl): ValidationErrors | null {
  return control.value && control.value < '1950-01-01' ? { tooOld: true } : null;
}
function wholeNumber(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  return v === null || v === '' || Number.isInteger(Number(v)) ? null : { wholeNumber: true };
}
function notBlank(control: AbstractControl): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.length > 0 && !control.value.trim() ? { blank: true } : null;
}

/** Human-readable message for each validator error (first match wins) */
const MESSAGES: Record<string, Record<string, string>> = {
  speciesId: { required: 'Choose a species.' },
  animalCount: {
    required: 'Enter how many animals you saw.', min: 'Enter at least 1.', max: 'Enter 10,000 or fewer.',
    wholeNumber: 'Enter a whole number.',
  },
  observedOn: { required: 'Enter the date of the sighting.', future: "The date can't be in the future.", tooOld: 'Enter a date from 1950 onwards.' },
  locationName: {
    required: 'Describe where you saw it.', blank: 'Describe where you saw it.',
    minlength: 'Use at least 2 characters.', maxlength: 'Keep it under 120 characters.',
  },
  region: { required: 'Choose a region.' },
  latitude: { required: 'Enter a latitude.', min: 'Latitude must be between -90 and 90.', max: 'Latitude must be between -90 and 90.' },
  longitude: { required: 'Enter a longitude.', min: 'Longitude must be between -180 and 180.', max: 'Longitude must be between -180 and 180.' },
  description: { maxlength: 'Keep the description under 1,000 characters.' },
};

type FieldName = keyof typeof MESSAGES;

@Component({
  selector: 'app-report-sighting',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, DemoNotice, LocationPicker],
  templateUrl: './report-sighting.html',
  styleUrl: './report-sighting.css',
})
export class ReportSighting {
  private readonly wildlifeData = inject(WildlifeData);
  private readonly fb = inject(FormBuilder);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly injector = inject(Injector);

  protected readonly regions = SIGHTING_REGIONS;
  protected readonly today = todayIso();
  protected readonly maxDescription = 1000;

  /* ---------- 1. The form model: every field, its starting value and its validators ---------- */
  protected readonly form = this.fb.group({
    speciesId: ['', Validators.required],
    animalCount: [1 as number | null, [Validators.required, Validators.min(1), Validators.max(10000), wholeNumber]],
    observedOn: [todayIso(), [Validators.required, notInFuture, notBefore1950]],
    locationName: ['', [Validators.required, notBlank, Validators.minLength(2), Validators.maxLength(120)]],
    region: ['', Validators.required],
    habitatId: [''],
    latitude: [null as number | null, [Validators.required, Validators.min(-90), Validators.max(90)]],
    longitude: [null as number | null, [Validators.required, Validators.min(-180), Validators.max(180)]],
    description: ['', Validators.maxLength(1000)],
  });

  /* ---------- 2. Data for the drop-downs ---------- */
  protected readonly species = rxResource({
    stream: () =>
      this.wildlifeData.getSpecies().pipe(
        map((r) => [...r.items].sort((a, b) => a.commonName.localeCompare(b.commonName))),
      ),
  });
  protected readonly habitats = rxResource({ stream: () => this.wildlifeData.getHabitats() });

  /** The species currently picked, used for the privacy note */
  private readonly selectedSpeciesId = signal('');
  protected readonly selectedSpecies = computed(() => {
    const id = Number(this.selectedSpeciesId());
    return this.species.hasValue() ? this.species.value().find((s) => s.id === id) : undefined;
  });
  protected readonly precisionKm = computed(() => {
    const sp = this.selectedSpecies();
    return sp ? locationPrecisionKm(sp.iucnStatus) : null;
  });

  /* ---------- 3. Form state ---------- */
  protected readonly submitAttempted = signal(false);
  protected readonly submitting = signal(false);
  protected readonly saved = signal<Sighting | null>(null);
  protected readonly generalError = signal<string | null>(null);
  /** Messages from the server's 422 response, keyed by field name */
  protected readonly serverErrors = signal<Record<string, string>>({});
  protected readonly descriptionLength = signal(0);

  protected readonly image = signal<File | null>(null);
  protected readonly imagePreview = signal<string | null>(null);
  protected readonly imageError = signal<string | null>(null);

  protected readonly locating = signal(false);
  protected readonly geoError = signal<string | null>(null);

  /* ---------- Map picker (Day 9) ---------- */
  protected readonly showPicker = signal(false);
  /** The coordinate fields as signals, so the picker's marker follows what the user types */
  protected readonly latitudeValue = toSignal(this.form.controls.latitude.valueChanges, { initialValue: null });
  protected readonly longitudeValue = toSignal(this.form.controls.longitude.valueChanges, { initialValue: null });

  constructor() {
    const destroyRef = inject(DestroyRef);

    // When a species is chosen, pre-fill region and habitat if the user hasn't set them yet
    this.form.controls.speciesId.valueChanges.pipe(takeUntilDestroyed()).subscribe((id) => {
      this.selectedSpeciesId.set(id ?? '');
      const sp = this.selectedSpecies();
      if (!sp) return;
      if (!this.form.controls.region.value && SIGHTING_REGIONS.includes(sp.region as SightingRegion)) {
        this.form.controls.region.setValue(sp.region);
      }
      const habitat = this.habitats.hasValue() ? this.habitats.value().items.find((h) => h.name === sp.habitat) : undefined;
      if (!this.form.controls.habitatId.value && habitat) {
        this.form.controls.habitatId.setValue(String(habitat.id));
      }
    });

    this.form.controls.description.valueChanges.pipe(takeUntilDestroyed()).subscribe((text) => {
      this.descriptionLength.set(text?.length ?? 0);
    });

    // Editing a field clears the server's message for that field
    for (const [name, control] of Object.entries(this.form.controls) as [string, AbstractControl][]) {
      control.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
        if (this.serverErrors()[name]) {
          const { [name]: _removed, ...rest } = this.serverErrors();
          this.serverErrors.set(rest);
        }
      });
    }

    // Free the memory used by the photo preview when leaving the page
    destroyRef.onDestroy(() => this.revokePreview());
  }

  /* ---------- 4. Showing errors ---------- */

  /** The message to show under a field, or null. Errors appear after the field is touched or on submit. */
  protected errorFor(name: FieldName): string | null {
    const server = this.serverErrors()[name];
    if (server) return server;
    const control = (this.form.controls as Record<string, AbstractControl>)[name];
    if (!control.errors || !(control.touched || this.submitAttempted())) return null;
    const key = Object.keys(control.errors).find((k) => MESSAGES[name][k]);
    return key ? MESSAGES[name][key] : 'Check this field.';
  }

  /* ---------- 5. Photo ---------- */
  protected onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.imageError.set(null);
    this.revokePreview();

    if (!file) {
      this.image.set(null);
      return;
    }
    // Quick checks for a friendly message. The server checks again properly.
    if (!IMAGE_TYPES.includes(file.type)) {
      this.imageError.set('Choose a JPEG, PNG or WebP image.');
    } else if (file.size > MAX_IMAGE_BYTES) {
      this.imageError.set('The photo must be 2 MB or smaller.');
    }
    if (this.imageError()) {
      input.value = '';
      this.image.set(null);
      return;
    }
    this.image.set(file);
    this.imagePreview.set(URL.createObjectURL(file));   // a temporary local URL, nothing is uploaded yet
  }

  protected removeImage(input: HTMLInputElement): void {
    input.value = '';
    this.image.set(null);
    this.imageError.set(null);
    this.revokePreview();
  }

  private revokePreview(): void {
    const url = this.imagePreview();
    if (url) URL.revokeObjectURL(url);
    this.imagePreview.set(null);
  }

  /* ---------- 6. "Use my location" ---------- */
  protected useMyLocation(): void {
    if (!('geolocation' in navigator)) {
      this.geoError.set('Your browser cannot share its location. Enter the coordinates instead.');
      return;
    }
    this.locating.set(true);
    this.geoError.set(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // 3 decimals (~100 m) is plenty: the server rounds much further before saving
        this.form.patchValue({
          latitude: Math.round(coords.latitude * 1000) / 1000,
          longitude: Math.round(coords.longitude * 1000) / 1000,
        });
        this.locating.set(false);
      },
      () => {
        this.geoError.set('Location was blocked or unavailable. Enter the coordinates instead.');
        this.locating.set(false);
      },
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  /** A click on the picker map fills both coordinate fields */
  protected onPicked(location: PickedLocation): void {
    this.form.patchValue(location);
    this.form.controls.latitude.markAsTouched();
    this.form.controls.longitude.markAsTouched();
    this.geoError.set(null);
  }

  /* ---------- 7. Submit ---------- */
  protected submit(): void {
    this.submitAttempted.set(true);
    this.generalError.set(null);
    if (this.form.invalid || this.imageError()) {
      this.form.markAllAsTouched();
      this.focusFirstError();
      return;
    }

    // FormData = the same format a classic HTML form upload uses, so a file can travel with the text
    const body = new FormData();
    for (const [key, value] of Object.entries(this.form.getRawValue())) {
      if (value !== null && value !== '') body.append(key, String(value));
    }
    const image = this.image();
    if (image) body.append('image', image, image.name);

    this.submitting.set(true);
    this.wildlifeData.createSighting(body).subscribe({
      next: (sighting) => {
        this.submitting.set(false);
        this.saved.set(sighting);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        if (err.status === 422) {
          const body = err.error as ValidationErrorResponse;
          this.serverErrors.set(body.fields ?? {});
          if (body.fields?.['image']) this.imageError.set(body.fields['image']);
          this.generalError.set(body.message ?? 'Please correct the highlighted fields.');
          this.focusFirstError();
        } else if (err.status === 413) {
          this.generalError.set('The photo is too large. Photos must be 2 MB or smaller.');
        } else {
          this.generalError.set("The sighting couldn't be saved. Check that the WildTrack server is running, then try again.");
        }
      },
    });
  }

  /** Start a fresh report after a successful one */
  protected reportAnother(): void {
    this.saved.set(null);
    this.submitAttempted.set(false);
    this.serverErrors.set({});
    this.generalError.set(null);
    this.revokePreview();
    this.image.set(null);
    this.showPicker.set(false);
    this.form.reset({ speciesId: '', animalCount: 1, observedOn: todayIso(), locationName: '', region: '',
      habitatId: '', latitude: null, longitude: null, description: '' });
  }

  /**
   * Move keyboard focus to the first field with an error, so keyboard and screen-reader users find it.
   * afterNextRender waits until Angular has updated the page, so aria-invalid is already set.
   */
  private focusFirstError(): void {
    afterNextRender(
      () => {
        const field = this.host.nativeElement.querySelector('[aria-invalid="true"]') as HTMLElement | null;
        field?.focus();
      },
      { injector: this.injector },
    );
  }
}