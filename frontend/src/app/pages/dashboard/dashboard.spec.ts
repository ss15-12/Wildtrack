import { TestBed } from '@angular/core/testing';
import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [Dashboard] }).compileComponents();
    const fixture = TestBed.createComponent(Dashboard);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  it('should show four summary cards with the real species counts', () => {
    const cards = el.querySelectorAll('app-stat-card');
    expect(cards.length).toBe(4);
    expect(cards[0].textContent).toContain('40');
    expect(cards[1].textContent).toContain('33');
    expect(cards[1].textContent).toContain('83%');
  });

  it('should render four chart cards, each with a canvas', () => {
    expect(el.querySelectorAll('app-chart-card').length).toBe(4);
    expect(el.querySelectorAll('canvas').length).toBe(4);
  });

  it('should label exactly the two sighting charts as demo data', () => {
    const demoTags = el.querySelectorAll('.chart-card__source--demo');
    expect(demoTags.length).toBe(2);
  });

  it('should give every chart a screen-reader description', () => {
    el.querySelectorAll('canvas').forEach((canvas) => {
      expect(canvas.getAttribute('role')).toBe('img');
      expect(canvas.getAttribute('aria-label')?.length).toBeGreaterThan(20);
    });
  });
});