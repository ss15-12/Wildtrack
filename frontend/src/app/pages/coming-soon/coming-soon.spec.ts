import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ComingSoon } from './coming-soon';

describe('ComingSoon', () => {
  it('should display the heading and day passed in as inputs', async () => {
    await TestBed.configureTestingModule({
      imports: [ComingSoon],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(ComingSoon);
    // setInput() simulates what the router does with route data
    fixture.componentRef.setInput('heading', 'Wildlife dashboard');
    fixture.componentRef.setInput('day', 3);
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Wildlife dashboard');
    expect(el.textContent).toContain('Day 3');
  });
});