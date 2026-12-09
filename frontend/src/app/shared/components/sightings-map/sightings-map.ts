import {
  Component, DestroyRef, ElementRef, ViewEncapsulation, afterNextRender, computed, effect, inject, input,
  signal, viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import * as L from 'leaflet';
import { IUCN_STATUSES } from '../../../core/models/iucn';
import { MapPoint } from '../../../core/models/sightings';
import { MAX_ZOOM, MapLocation, TILE_ATTRIBUTION, TILE_URL, groupByLocation, markerRadius } from '../../map/map-utils';

const POPUP_LIMIT = 6;   // sightings listed per popup before "+ N more"

/**
 * A Leaflet map showing one circle per location.
 *
 * Leaflet is not an Angular library: it manages its own piece of the page.
 * So Angular gives it an empty <div>, and this component translates between the two worlds:
 * Angular inputs in, Leaflet layers out.
 */
@Component({
  selector: 'app-sightings-map',
  template: `<div #mapEl class="wt-map" role="region" aria-label="Map of sighting locations"></div>`,
  styleUrl: './sightings-map.css',
  // Leaflet creates its own HTML, which Angular's normal (encapsulated) styles can't reach.
  // None = these styles are global, so every selector in the CSS file starts with .wt-map to stay contained.
  encapsulation: ViewEncapsulation.None,
})
export class SightingsMap {
  private readonly router = inject(Router);
  private readonly mapEl = viewChild.required<ElementRef<HTMLDivElement>>('mapEl');

  readonly points = input.required<MapPoint[]>();

  protected readonly locations = computed(() => groupByLocation(this.points()));

  private map?: L.Map;
  private readonly markers = L.layerGroup();
  private precisionCircle?: L.Circle;
  private readonly ready = signal(false);

  constructor() {
    // 1. Create the map once the <div> exists in the page (Leaflet needs a real element with a size)
    afterNextRender(() => {
      this.map = L.map(this.mapEl().nativeElement, {
        center: [20, 10],
        zoom: 2,
        minZoom: 2,
        maxZoom: MAX_ZOOM,
        worldCopyJump: true,             // panning past the date line wraps around smoothly
      });
      L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: MAX_ZOOM }).addTo(this.map);
      this.markers.addTo(this.map);
      this.ready.set(true);
    });

    // 2. Redraw the markers whenever the points change (and once the map is ready)
    effect(() => {
      const locations = this.locations();
      if (this.ready()) this.draw(locations);
    });

    // 3. Leaflet keeps listeners on window; remove the map when the component is destroyed
    inject(DestroyRef).onDestroy(() => this.map?.remove());
  }

  private draw(locations: MapLocation[]): void {
    const map = this.map!;
    this.markers.clearLayers();

    for (const loc of locations) {
      const marker = L.circleMarker([loc.latitude, loc.longitude], {
        radius: markerRadius(loc.points.length),
        className: `wt-marker wt-marker--${loc.mostAtRisk.toLowerCase()}`,
        weight: 1.5,
      });
      marker.bindTooltip(`${loc.points[0].locationName}: ${loc.points.length} sighting${loc.points.length === 1 ? '' : 's'}`);
      marker.bindPopup(() => this.popupFor(loc), { maxWidth: 280, autoPanPadding: [60, 60] });

      // While a popup is open, show the area the location really stands for
      marker.on('popupopen', () => {
        this.precisionCircle = L.circle([loc.latitude, loc.longitude], {
          radius: loc.precisionKm * 1000,     // metres
          className: 'wt-precision',
          interactive: false,
        }).addTo(map);
      });
      marker.on('popupclose', () => this.precisionCircle?.remove());

      this.markers.addLayer(marker);
    }

    // Zoom to fit the results (never closer than zoom 5, so one point doesn't fill the screen)
    if (locations.length > 0) {
      const bounds = L.latLngBounds(locations.map((l) => [l.latitude, l.longitude] as L.LatLngTuple));
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 5 });
    }
  }

  /**
   * Popup content built with DOM methods and textContent, never innerHTML:
   * location names come from users, and textContent can't run injected HTML or scripts (XSS).
   */
  private popupFor(loc: MapLocation): HTMLElement {
    const root = el('div', 'wt-popup');
    root.append(el('h3', 'wt-popup__title', loc.points[0].locationName));
    root.append(el('p', 'wt-popup__coords',
      `≈ ${loc.latitude.toFixed(1)}, ${loc.longitude.toFixed(1)} · accurate to about ${loc.precisionKm} km`));

    const list = el('ul', 'wt-popup__list');
    for (const p of loc.points.slice(0, POPUP_LIMIT)) {
      const item = el('li', 'wt-popup__item');
      const link = el('a', 'wt-popup__species', p.speciesName) as HTMLAnchorElement;
      link.href = `/species/${p.speciesId}`;
      // Navigate inside the Angular app instead of reloading the whole page
      link.addEventListener('click', (event) => {
        event.preventDefault();
        this.router.navigate(['/species', p.speciesId]);
      });
      item.append(link);
      item.append(el('span', `wt-popup__status wt-popup__status--${p.iucnStatus.toLowerCase()}`, p.iucnStatus));
      item.lastElementChild!.setAttribute('title', IUCN_STATUSES[p.iucnStatus].label);
      const tag = p.source === 'demo' ? 'Demo' : p.status === 'pending' ? 'Pending review' : 'Approved';
      item.append(el('span', 'wt-popup__meta',
        `${formatDate(p.observedOn)} · ${p.animalCount.toLocaleString()} ${p.animalCount === 1 ? 'animal' : 'animals'} · ${tag}`));
      list.append(item);
    }
    root.append(list);

    const more = loc.points.length - POPUP_LIMIT;
    if (more > 0) root.append(el('p', 'wt-popup__more', `+ ${more} more sighting${more === 1 ? '' : 's'} here`));
    return root;
  }
}

/** Create an element with a class and (safe) text */
function el(tag: string, className: string, text?: string): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}