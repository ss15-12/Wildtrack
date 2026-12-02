import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Temporary placeholder page. Each route passes its own `data`, which
 * withComponentInputBinding() delivers into these inputs automatically.
 */
@Component({
  selector: 'app-coming-soon',
  imports: [RouterLink],
  templateUrl: './coming-soon.html',
  styleUrl: './coming-soon.css',
})
export class ComingSoon {
  readonly heading = input.required<string>(); // required: the page is meaningless without it
  readonly day = input<number>();              // optional: undefined if not given
  readonly summary = input('');                // optional, with a default value
}