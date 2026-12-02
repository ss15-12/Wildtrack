import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

/** Shape of one navigation link */
interface NavLink {
  label: string;
  path: string;
}

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class Navbar {
  /** Single source of truth for the menu: add a page here and it appears everywhere */
  protected readonly links: NavLink[] = [
    { label: 'Dashboard', path: '/dashboard' },
    { label: 'Species', path: '/species' },
    { label: 'Endangered', path: '/endangered' },
    { label: 'Sightings', path: '/sightings' },
    { label: 'Map', path: '/map' },
    { label: 'Analytics', path: '/analytics' },
  ];

  /** Is the mobile menu open? */
  protected readonly menuOpen = signal(false);

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open); // flip true <-> false
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }
}