import { TestBed } from '@angular/core/testing';
import { StatusBadge } from './status-badge';

describe('StatusBadge', () => {
  async function render(status: string, compact = false) {
    await TestBed.configureTestingModule({ imports: [StatusBadge] }).compileComponents();
    const fixture = TestBed.createComponent(StatusBadge);
    fixture.componentRef.setInput('status', status);
    fixture.componentRef.setInput('compact', compact);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('should show code, full label and a status-specific class', async () => {
    const el = await render('CR');
    expect(el.textContent).toContain('CR');
    expect(el.textContent).toContain('Critically Endangered');
    expect(el.querySelector('.badge')!.classList).toContain('badge--cr');
  });

  it('should hide the label in compact mode', async () => {
    const el = await render('VU', true);
    expect(el.textContent).toContain('VU');
    expect(el.textContent).not.toContain('Vulnerable');
  });
});