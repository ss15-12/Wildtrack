import {
  Component, DestroyRef, ElementRef, ViewEncapsulation, afterNextRender, effect, inject, input, output, signal,
  viewChild,
} from '@angular/core';
import * as L from 'leaflet';
import { MAX_ZOOM, TILE_ATTRIBUTION, TILE_URL, roundCoordinate, wrapLongitude } from '../../map/map-utils';

export interface PickedLocation {
  latitude: number;
  longitude: number;
}

/**
 * A small map for the report form: click to choose where the animal was seen.
 * The dashed circle shows the area WildTrack will actually store after rounding.
 */
@Component({
  selector: 'app-location-picker',
  template: `
    <div #mapEl class="wt-map wt-picker" role="application"
      aria-label="Map: click to set the sighting location. You can also type the coordinates."></div>
  `,
  styles: `
    .wt-picker { min-height: 280px; height: 280px; cursor: crosshair; }
    .wt-picker .wt-picked { fill: var(--color-forest); fill-opacity: 1; stroke: #fff; stroke-width: 2; }
  `,
  encapsulation: ViewEncapsulation.None,
})
export class LocationPicker {
  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');

  /** The coordinates currently in the form (null until chosen) */
  readonly latitude = input<number | null>(null);
  readonly longitude = input<number | null>(null);
  /** How much the server will round, so the circle shows the stored area */
  readonly precisionKm = input<number | null>(null);

  /** Emitted when the user clicks the map */
  readonly picked = output<PickedLocation>();

  private map?: L.Map;
  private marker?: L.CircleMarker;
  private area?: L.Circle;
  private readonly ready = signal(false);

  constructor() {
    afterNextRender(() => {
      this.map = L.map(this.mapEl().nativeElement, { center: [20, 10], zoom: 2, minZoom: 2, maxZoom: MAX_ZOOM });
      L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: MAX_ZOOM }).addTo(this.map);
      this.map.on('click', (event: L.LeafletMouseEvent) => {
        // From the world view, zoom in on the clicked spot so a second click can refine it
        if (this.map!.getZoom() < 5) this.map!.setView(event.latlng, 5);
        this.picked.emit({
          latitude: roundCoordinate(event.latlng.lat),
          longitude: roundCoordinate(wrapLongitude(event.latlng.lng)),
        });
      });
      this.ready.set(true);
    });

    // Keep the marker in sync with the form, whether the user clicked or typed
    effect(() => {
      const lat = this.latitude();
      const lng = this.longitude();
      const km = this.precisionKm();
      if (!this.ready()) return;
      this.marker?.remove();
      this.area?.remove();
      if (lat === null || lng === null || Math.abs(lat) > 90 || Math.abs(lng) > 180) return;

      this.area = L.circle([lat, lng], { radius: (km ?? 10) * 1000, className: 'wt-precision', interactive: false })
        .addTo(this.map!);
      this.marker = L.circleMarker([lat, lng], { radius: 6, className: 'wt-picked' }).addTo(this.map!);
    });

    inject(DestroyRef).onDestroy(() => this.map?.remove());
  }
}