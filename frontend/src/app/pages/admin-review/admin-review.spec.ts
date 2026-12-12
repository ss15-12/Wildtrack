import { HttpErrorResponse } from '@angular/common/http';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ReviewQueue } from '../../core/models/admin';
import { AdminApi } from '../../core/services/admin-api';
import { Auth } from '../../core/services/auth';
import { WildlifeData } from '../../core/services/wildlife-data';
import { MOCK_REVIEW_QUEUE } from '../../testing/mock_data';
import { AdminReview } from './admin-review';

async function setup(queue: ReviewQueue = MOCK_REVIEW_QUEUE) {
  const adminApi = {
    listSightings: vi.fn(() => of(queue)),
    review: vi.fn(() => of({ ...queue.items[0], status: 'approved' })),
  };
  const auth = { username: signal('ranger'), logout: vi.fn() };
  TestBed.configureTestingModule({
    imports: [AdminReview],
    providers: [
      provideRouter([]),
      { provide: AdminApi, useValue: adminApi },
      { provide: Auth, useValue: auth },
      { provide: WildlifeData, useValue: { sightingImageUrl: (p: string) => `/api/${p}` } },
    ],
  });
  const fixture: ComponentFixture<AdminReview> = TestBed.createComponent(AdminReview);
  await fixture.whenStable();
  return { fixture, adminApi, auth, el: fixture.nativeElement as HTMLElement };
}

/** Buttons whose text is exactly `text` inside `scope` (e.g. '.item__actions' or '.tabs') */
const buttons = (el: HTMLElement, text: string, scope = '.item__actions') =>
  [...el.querySelectorAll<HTMLButtonElement>(`${scope} button`)].filter((b) => b.textContent!.trim() === text);
/** A status tab: its text also contains the count, so match the start */
const tab = (el: HTMLElement, label: string) =>
  [...el.querySelectorAll<HTMLButtonElement>('.tabs button')].find((b) => b.textContent!.trim().startsWith(label))!;

describe('AdminReview', () => {
  it('should list pending submissions with their details and counts', async () => {
    const { el, adminApi } = await setup();
    expect(adminApi.listSightings).toHaveBeenCalledWith('pending', 1);
    expect(el.querySelectorAll('.item').length).toBe(2);
    expect(el.querySelector('.item__title')!.textContent).toContain('Sumatran orangutan');
    expect(el.querySelector('.item__photo img')!.getAttribute('src')).toBe('/api/sightings/images/abc.jpg');
    expect(el.querySelector('.tabs')!.textContent).toContain('250');
    expect(el.textContent).toContain('Signed in as ranger');
  });

  it('should show the previous decision and its note', async () => {
    const { el } = await setup();
    expect(el.querySelectorAll('.item__history')[0].textContent).toContain('Rejected by ranger');
    expect(el.querySelectorAll('.item__history')[0].textContent).toContain('Blurry photo');
  });

  it('should approve with the typed note, then reload the list', async () => {
    const { fixture, el, adminApi } = await setup();
    const note = el.querySelector<HTMLInputElement>('#note-8')!;
    note.value = '  Clear photo ';
    note.dispatchEvent(new Event('input'));
    buttons(el, 'Approve')[0].click();
    await fixture.whenStable();

    expect(adminApi.review).toHaveBeenCalledWith(8, 'approved', 'Clear photo');
    expect(adminApi.listSightings).toHaveBeenCalledTimes(2);               // reloaded with new counts
    expect(el.querySelector('[aria-live]')!.textContent).toContain('Sumatran orangutan sighting #8 approved.');
  });

  it('should show only the buttons that change something', async () => {
    const approved = { ...MOCK_REVIEW_QUEUE, status: 'approved' as const,
      items: [{ ...MOCK_REVIEW_QUEUE.items[0], status: 'approved' as const }] };
    const { el } = await setup(approved);
    expect(buttons(el, 'Approve').length).toBe(0);
    expect(buttons(el, 'Reject').length).toBe(1);
  });

  it('should switch lists with the status buttons', async () => {
    const { fixture, el, adminApi } = await setup();
    tab(el, 'Rejected').click();
    await fixture.whenStable();
    expect(adminApi.listSightings).toHaveBeenLastCalledWith('rejected', 1);
    expect(tab(el, 'Rejected').getAttribute('aria-pressed')).toBe('true');
  });

  it('should report a failed decision', async () => {
    const { fixture, el, adminApi } = await setup();
    adminApi.review.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { message: 'Keep the note under 500 characters.' } })));
    buttons(el, 'Reject')[0].click();
    await fixture.whenStable();
    expect(el.querySelector('.review__message--error')!.textContent).toContain('Keep the note under 500 characters.');
  });

  it('should say when there is nothing left to review', async () => {
    const { el } = await setup({ ...MOCK_REVIEW_QUEUE, items: [], count: 0, total: 0 });
    expect(el.querySelector('.empty')!.textContent).toContain('Nothing to review');
  });

  it('should sign out', async () => {
    const { el, auth } = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    buttons(el, 'Sign out', '.review__account')[0].click();
    expect(auth.logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/admin/login');
  });
});