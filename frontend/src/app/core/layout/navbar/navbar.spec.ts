import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Navbar } from './navbar';

describe('Navbar', () => {
  let fixture: ComponentFixture<Navbar>;
  let el: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Navbar],
      providers: [provideRouter([])], // routerLink needs a router to exist
    }).compileComponents();

    fixture = TestBed.createComponent(Navbar);
    el = fixture.nativeElement;
    await fixture.whenStable();
  });

  it('should render all six page links', () => {
    expect(el.querySelectorAll('.nav-links__link').length).toBe(6);
  });

  it('should open and close the mobile menu', async () => {
    const toggle = el.querySelector<HTMLButtonElement>('.menu-toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector('.nav-links')!.classList).toContain('nav-links--open');

    toggle.click();
    await fixture.whenStable();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });
});