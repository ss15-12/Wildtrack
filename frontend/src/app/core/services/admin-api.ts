import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ReviewDecision, ReviewItem, ReviewQueue } from '../models/admin';
import { SightingStatus } from '../models/sightings';

/** Admin-only API calls. The auth interceptor adds the token, so nothing here touches it. */
@Service()
export class AdminApi {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/admin`;

  listSightings(status: SightingStatus, page = 1): Observable<ReviewQueue> {
    const params = new HttpParams().set('status', status).set('page', page);
    return this.http.get<ReviewQueue>(`${this.api}/sightings`, { params });
  }

  review(id: number, status: ReviewDecision, note?: string): Observable<ReviewItem> {
    return this.http.patch<ReviewItem>(`${this.api}/sightings/${id}`, { status, note: note || null });
  }
}