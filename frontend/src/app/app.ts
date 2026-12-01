import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  imports: [RouterOutlet],        // standalone component: declares what its template uses
  selector: 'app-root',           // matches <app-root> in index.html
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App {
  // signal(): a reactive value. When it changes, Angular updates the screen automatically
  protected readonly title = signal('WildTrack');
}