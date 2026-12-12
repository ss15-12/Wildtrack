import { HttpClient } from '@angular/common/http';
import { Service, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AdminSession } from '../models/admin';

const STORAGE_KEY = 'wildtrack.adminSession';

/**
 * The admin's sign-in state.
 *
 * The session is kept in sessionStorage: it survives a page reload but is cleared when the tab
 * closes, which suits a shared or public computer better than localStorage. Being able to read
 * the token from script is the trade-off: the site must never run untrusted script (Angular
 * escapes everything it displays, which protects against that).
 */
@Service()
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly session = signal<AdminSession | null>(readStoredSession());

  /** Username of the signed-in admin, or null */
  readonly username = computed(() => this.session()?.username ?? null);

  /** True while a session exists and hasn't passed its expiry time */
  isSignedIn(): boolean {
    const session = this.session();
    return session !== null && Date.parse(session.expiresAt) > Date.now();
  }

  /** The token to send with admin requests, or null if not signed in */
  token(): string | null {
    return this.isSignedIn() ? this.session()!.token : null;
  }

  login(username: string, password: string): Observable<AdminSession> {
    return this.http
      .post<AdminSession>(`${environment.apiUrl}/auth/login`, { username, password })
      .pipe(tap((session) => this.store(session)));
  }

  /** Forget the session. Tokens can't be cancelled on the server, but this one simply expires unused. */
  logout(): void {
    this.store(null);
  }

  private store(session: AdminSession | null): void {
    this.session.set(session);
    try {
      if (session) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked (e.g. strict privacy settings): the session then lasts until a reload
    }
  }
}

function readStoredSession(): AdminSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    const session = raw ? (JSON.parse(raw) as AdminSession) : null;
    return session?.token && session.expiresAt ? session : null;
  } catch {
    return null;
  }
}

/**
 * Where to go after signing in. Only admin pages are allowed, so a link like
 * /admin/login?returnUrl=https://evil.example can't send the admin to another site.
 */
export function safeReturnUrl(url: string | null | undefined): string {
  const isAdminPage = !!url && /^\/admin(\/|\?|$)/.test(url) && !url.startsWith('/admin/login');
  return isAdminPage ? url! : '/admin';
}