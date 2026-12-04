import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, of } from 'rxjs';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { SectionHeader } from '../../shared/components/section-header/section-header';
import { SpeciesCard } from '../../shared/components/species-card/species-card';
import { StatCard } from '../../shared/components/stat-card/stat-card';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';

interface Threat {
  icon: 'habitat' | 'climate' | 'exploitation' | 'invasive';
  title: string;
  text: string;
}

interface FeaturePreview {
  id: 'dashboard' | 'species' | 'map' | 'sightings';
  label: string;
  title: string;
  description: string;
  points: string[];
  link: string;
  linkLabel: string;
}

@Component({
  selector: 'app-home',
  imports: [RouterLink, NgOptimizedImage, ErrorState, SectionHeader, StatCard, SpeciesCard, StatusBadge],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class Home {
  // inject() asks Angular's dependency-injection system for the shared service
  private readonly wildlifeData = inject(WildlifeData);

  // Each request has three states: loading (undefined), success (data) or error.
  protected readonly statsError = signal(false);
  protected readonly stats = toSignal(
    this.wildlifeData.getSummary().pipe(
      // If the request fails: remember the error, then emit undefined instead of crashing
      catchError(() => {
        this.statsError.set(true);
        return of(undefined);
      }),
    ),
  );

  protected readonly featuredError = signal(false);
  protected readonly featuredSpecies = toSignal(
    this.wildlifeData.getFeaturedSpecies().pipe(
      catchError(() => {
        this.featuredError.set(true);
        return of(undefined);
      }),
    ),
  );

  // Hero photo credit: fill in after adding images/hero.jpg (see docs/image-credits.md)
  protected readonly heroCredit = '';
  protected readonly heroImageFailed = signal(false);

  // Decorative bar heights for the dashboard preview (not data)
  protected readonly previewBars = [38, 62, 47, 84, 55, 71];

  protected readonly threats: Threat[] = [
    {
      icon: 'habitat',
      title: 'Habitat loss',
      text: 'Clearing forests, wetlands and grasslands removes the space species need to feed, shelter and breed.',
    },
    {
      icon: 'climate',
      title: 'Climate change',
      text: 'Shifting temperatures and rainfall push species out of the ranges they are adapted to.',
    },
    {
      icon: 'exploitation',
      title: 'Overexploitation',
      text: 'Poaching, illegal trade and unsustainable fishing remove animals faster than populations recover.',
    },
    {
      icon: 'invasive',
      title: 'Invasive species & pollution',
      text: 'Introduced predators, disease and pollutants strain ecosystems that have no defences against them.',
    },
  ];

  protected readonly features: FeaturePreview[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      title: 'See the big picture at a glance',
      description: 'Summary cards and interactive charts turn the database into conservation insight.',
      points: ['Species by conservation status', 'Sightings by region', 'Most frequently recorded species'],
      link: '/dashboard',
      linkLabel: 'Open dashboard',
    },
    {
      id: 'species',
      label: 'Species explorer',
      title: 'Search every species in the database',
      description: 'Find species by name and narrow results by group, status or habitat.',
      points: ['Search common or scientific names', 'Filter by category, status and habitat', 'Detail pages with threats and actions'],
      link: '/species',
      linkLabel: 'Explore species',
    },
    {
      id: 'map',
      label: 'Wildlife map',
      title: 'Explore where wildlife is recorded',
      description: 'An interactive map of observation records, with details in every marker.',
      points: ['Filter by species and region', 'Popups with sighting details', 'Locations generalised to protect threatened wildlife'],
      link: '/map',
      linkLabel: 'Open map',
    },
    {
      id: 'sightings',
      label: 'Sightings',
      title: 'Record what you observe',
      description: 'Submit an observation through a validated form and browse the full history.',
      points: ['Guided, validated observation form', 'Searchable, filterable history', 'Clearly labelled demonstration records'],
      link: '/sightings',
      linkLabel: 'View sightings',
    },
  ];

  /** Index of the selected feature tab */
  protected readonly activeIndex = signal(0);

  /** Derived value: recalculates automatically whenever activeIndex() changes */
  protected readonly activeFeature = computed(() => this.features[this.activeIndex()]);

  protected selectFeature(index: number): void {
    this.activeIndex.set(index);
  }

  /** Arrow keys move between tabs (standard keyboard pattern for tab lists) */
  protected onTabKeydown(event: KeyboardEvent, index: number): void {
    const last = this.features.length - 1;
    let next: number | null = null;

    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    if (event.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = last;
    if (next === null) return;

    event.preventDefault();
    this.selectFeature(next);
    // Move keyboard focus to the newly selected tab button
    const tabs = (event.currentTarget as HTMLElement).parentElement?.children;
    (tabs?.[next] as HTMLElement | undefined)?.focus();
  }
}