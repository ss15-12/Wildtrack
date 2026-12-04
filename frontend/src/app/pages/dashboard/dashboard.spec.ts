import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_DASHBOARD } from '../../testing/mock_data';
import { Dashboard } from './dashboard';

async function setup(fakeService: Partial<WildlifeData>) {
  await TestBed.configureTestingModule({
    imports: [Dashboard],
    providers: [{ provide: WildlifeData, useValue: fakeService }],
  }).compileComponents();
  const fixture = TestBed.createComponent(Dashboard);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('Dashboard', () => {
  describe('when the API responds', () => {
    let el: HTMLElement;

    beforeEach(async () => {
      el = await setup({ getDashboard: () => of(MOCK_DASHBOARD) });
    });

    it('should show four summary cards with the species counts', () => {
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
      expect(el.querySelectorAll('.chart-card__source--demo').length).toBe(2);
    });

    it('should give every chart a screen-reader description', () => {
      el.querySelectorAll('canvas').forEach((canvas) => {
        expect(canvas.getAttribute('role')).toBe('img');
        expect(canvas.getAttribute('aria-label')?.length).toBeGreaterThan(20);
      });
    });
  });

  describe('when the API fails', () => {
    it('should show an error message and no charts', async () => {
      const el = await setup({ getDashboard: () => throwError(() => new Error('API down')) });
      expect(el.querySelector('app-error-state')).toBeTruthy();
      expect(el.querySelectorAll('canvas').length).toBe(0);
    });
  });
});