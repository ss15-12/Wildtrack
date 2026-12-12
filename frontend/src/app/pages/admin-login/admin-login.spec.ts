import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { AdminSession } from '../../core/models/admin';
import { Auth } from '../../core/services/auth';
import { AdminLogin, loginErrorMessage } from './admin-login';

const SESSION: AdminSession = { token: 'abc', username: 'ranger', expiresAt: '2099-01-01T00:00:00Z' };

async function setup(login: (u: string, p: string) => Observable<AdminSession>, inputs: Record<string, string> = {}) {
  const auth = { login: vi.fn(login), isSignedIn: () => false };
  TestBed.configureTestingModule({ imports: [AdminLogin], providers: [provideRouter([]), { provide: Auth, useValue: auth }] });
  const fixture: ComponentFixture<AdminLogin> = TestBed.createComponent(AdminLogin);
  for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  await fixture.whenStable();
  return { fixture, auth, navigate, el: fixture.nativeElement as HTMLElement };
}

function fillIn(el: HTMLElement, username: string, password: string) {
  for (const [id, value] of [['username', username], ['password', password]]) {
    const input = el.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  }
}

async function submit(fixture: ComponentFixture<AdminLogin>) {
  (fixture.nativeElement as HTMLElement).querySelector('form')!.dispatchEvent(new Event('submit'));
  await fixture.whenStable();
}

describe('AdminLogin', () => {
  it('should ask for both fields before sending anything', async () => {
    const { fixture, auth, el } = await setup(() => of(SESSION));
    await submit(fixture);
    expect(auth.login).not.toHaveBeenCalled();
    expect(el.querySelectorAll('.field__error').length).toBe(2);
    expect(el.querySelector('#username')!.getAttribute('aria-invalid')).toBe('true');
  });

  it('should sign in and return to the page the admin wanted', async () => {
    const { fixture, auth, navigate, el } = await setup(() => of(SESSION), { returnUrl: '/admin?page=2' });
    fillIn(el, '  ranger ', 'Correct-Horse-42');
    await submit(fixture);
    expect(auth.login).toHaveBeenCalledWith('ranger', 'Correct-Horse-42');     // username trimmed
    expect(navigate).toHaveBeenCalledWith('/admin?page=2');
  });

  it('should ignore a return address outside the admin area', async () => {
    const { fixture, navigate, el } = await setup(() => of(SESSION), { returnUrl: 'https://evil.example' });
    fillIn(el, 'ranger', 'Correct-Horse-42');
    await submit(fixture);
    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('should explain a rejected sign-in and clear the password', async () => {
    const { fixture, el } = await setup(() => throwError(() => new HttpErrorResponse({ status: 401 })));
    fillIn(el, 'ranger', 'wrong');
    await submit(fixture);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Incorrect username or password.');
    expect(el.querySelector<HTMLInputElement>('#password')!.value).toBe('');
  });

  it('should say when the session has expired', async () => {
    const { el } = await setup(() => of(SESSION), { expired: '1' });
    expect(el.querySelector('[role="status"]')!.textContent).toContain('Your session has ended');
  });
});

describe('loginErrorMessage', () => {
  it('should turn the status code into plain words', () => {
    expect(loginErrorMessage(new HttpErrorResponse({ status: 429, error: { retryAfter: 600 } })))
      .toBe('Too many failed sign-ins. Try again in 10 minutes.');
    expect(loginErrorMessage(new HttpErrorResponse({ status: 429, error: { retryAfter: 30 } })))
      .toBe('Too many failed sign-ins. Try again in 1 minute.');
    expect(loginErrorMessage(new HttpErrorResponse({ status: 0 }))).toContain("Can't reach the WildTrack server");
    expect(loginErrorMessage(new HttpErrorResponse({ status: 500 }))).toBe('Signing in failed. Please try again.');
  });
});