import { Component, input } from '@angular/core';

/** Friendly message shown when data fails to load, with a retry button */
@Component({
  selector: 'app-error-state',
  templateUrl: './error-state.html',
  styleUrl: './error-state.css',
})
export class ErrorState {
  readonly title = input("Couldn't load wildlife data");
  readonly message = input('The WildTrack service may be starting up or temporarily unavailable. Please try again in a moment.');

  protected retry(): void {
    window.location.reload(); // simplest reliable retry: reload the page and request again
  }
}