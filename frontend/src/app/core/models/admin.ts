import { Sighting, SightingStatus } from './sightings';

/** POST /api/auth/login -> what the browser keeps while an admin is signed in */
export interface AdminSession {
  token: string;
  username: string;
  /** ISO date-time; the server refuses the token after this */
  expiresAt: string;
}

export type ReviewDecision = 'approved' | 'rejected';

export interface SightingReview {
  decision: ReviewDecision;
  note: string | null;
  reviewedBy: string;
  reviewedAt: string;
}

/** A sighting as the admin sees it: the public fields plus the most recent decision */
export interface ReviewItem extends Sighting {
  lastReview: SightingReview | null;
}

/** GET /api/admin/sightings */
export interface ReviewQueue {
  status: SightingStatus;
  counts: Record<SightingStatus, number>;
  count: number;
  total: number;
  page: number;
  pages: number;
  perPage: number;
  items: ReviewItem[];
}