import { DecimalPipe } from '@angular/common';
import { Component, input } from '@angular/core';

/** One headline number with a label. Reused on the Day 3 dashboard. */
@Component({
  selector: 'app-stat-card',
  imports: [DecimalPipe],
  templateUrl: './stat-card.html',
  styleUrl: './stat-card.css',
})
export class StatCard {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly hint = input('');
}