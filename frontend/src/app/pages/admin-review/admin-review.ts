import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { ReviewDecision, ReviewItem } from '../../core/models/admin';
import { SightingStatus } from '../../core/models/sightings';
import { AdminApi } from '../../core/services/admin-api';
import { Auth } from '../../core/services/auth';
import { WildlifeData } from '../../core/services/wildlife-data';
import { ErrorState } from '../../shared/components/error-state/error-state';
import { StatusBadge } from '../../shared/components/status-badge/status-badge';

/** The three lists an admin can work through */
export const REVIEW_TABS: { status: SightingStatus; label: string }[] = [
  { status: 'pending', label: 'Pending' },
  { status: 'approved', label: 'Approved' },
  { status: 'rejected', label: 'Rejected' },
];

@Component({
  selector: 'app-admin-review',
  imports: [DatePipe, DecimalPipe, ErrorState, StatusBadge],
  templateUrl: './admin-review.html',
  styleUrl: './admin-review.css',
})
export class AdminReview {
  private readonly adminApi = inject(AdminApi);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly wildlifeData = inject(WildlifeData);

  protected readonly tabs = REVIEW_TABS;
  protected readonly username = this.auth.username;

  protected readonly status = signal<SightingStatus>('pending');
  protected readonly page = signal(1);

  /** Loads again automatically whenever status or page changes */
  protected readonly queue = rxResource({
    params: () => ({ status: this.status(), page: this.page() }),
    stream: ({ params }) => this.adminApi.listSightings(params.status, params.page),
  });
  protected readonly data = computed(() => (this.queue.hasValue() ? this.queue.value() : undefined));

  /** Notes typed by the admin, by sighting id */
  protected readonly notes = signal<Record<number, string>>({});
  /** The sighting being saved right now (its buttons are disabled meanwhile) */
  protected readonly busyId = signal<number | null>(null);
  /** Last result, read out by screen readers (aria-live) */
  protected readonly message = signal<{ text: string; tone: 'ok' | 'error' } | null>(null);

  protected selectTab(status: SightingStatus): void {
    this.status.set(status);
    this.page.set(1);
    this.message.set(null);
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected setNote(id: number, value: string): void {
    this.notes.update((notes) => ({ ...notes, [id]: value }));
  }

  protected photoUrl(item: ReviewItem): string | null {
    return item.imagePath ? this.wildlifeData.sightingImageUrl(item.imagePath) : null;
  }

  protected decide(item: ReviewItem, decision: ReviewDecision): void {
    this.busyId.set(item.id);
    this.adminApi.review(item.id, decision, this.notes()[item.id]?.trim()).subscribe({
      next: () => {
        this.busyId.set(null);
        this.notes.update(({ [item.id]: _removed, ...rest }) => rest);
        this.message.set({
          text: `${item.speciesName} sighting #${item.id} ${decision}.`,
          tone: 'ok',
        });
        // reload() keeps the current list on screen until the new one arrives (no "Loading…" flash)
        this.queue.reload();
      },
      error: (err: HttpErrorResponse) => {
        this.busyId.set(null);
        // 401 is handled by the interceptor (it signs out and opens the sign-in page)
        if (err.status !== 401) {
          this.message.set({ text: err.error?.message ?? `Couldn't save the decision for #${item.id}.`, tone: 'error' });
        }
      },
    });
  }

  protected signOut(): void {
    this.auth.logout();
    this.router.navigateByUrl('/admin/login');
  }
}