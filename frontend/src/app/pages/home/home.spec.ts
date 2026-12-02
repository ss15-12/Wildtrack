import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Home } from './home';

describe('Home', () => {
  let fixture: ComponentFixture<Home>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Home],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Home);
    await fixture.whenStable();
    el = fixture.nativeElement;
  });

  it('should render the hero heading', () => {
    expect(el.querySelector('h1')?.textContent).toContain('at stake in the wild');
  });

  it('should show four stat cards and the demo-data label', () => {
    expect(el.querySelectorAll('app-stat-card').length).toBe(4);
    expect(el.querySelector('.demo-tag')?.textContent).toContain('Demo data');
  });

  it('should show three featured species cards', () => {
    expect(el.querySelectorAll('app-species-card').length).toBe(3);
  });

  it('should switch the feature panel when a tab is clicked', async () => {
    const tabs = el.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    tabs[2].click(); // "Wildlife map"
    await fixture.whenStable();

    expect(tabs[2].getAttribute('aria-selected')).toBe('true');
    expect(tabs[0].getAttribute('aria-selected')).toBe('false');
    expect(el.querySelector('[role="tabpanel"] h3')?.textContent).toContain('where wildlife is recorded');
  });
});