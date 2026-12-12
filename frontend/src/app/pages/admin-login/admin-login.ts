import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth, safeReturnUrl } from '../../core/services/auth';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule],
  templateUrl: './admin-login.html',
  styleUrl: './admin-login.css',
})
export class AdminLogin {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);

  /** From the URL (?returnUrl=/admin&expired=1), via withComponentInputBinding */
  readonly returnUrl = input<string>();
  readonly expired = input<string>();

  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', [Validators.required, Validators.maxLength(40)]],
    password: ['', [Validators.required, Validators.maxLength(200)]],
  });
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly submitAttempted = signal(false);

  constructor() {
    // Already signed in: there is nothing to do here
    if (this.auth.isSignedIn()) this.router.navigateByUrl('/admin');
  }

  protected showError(field: 'username' | 'password'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.submitAttempted());
  }

  protected submit(): void {
    this.submitAttempted.set(true);
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { username, password } = this.form.getRawValue();
    this.submitting.set(true);
    this.auth.login(username.trim(), password).subscribe({
      next: () => {
        this.submitting.set(false);
        this.router.navigateByUrl(safeReturnUrl(this.returnUrl()));
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.form.controls.password.reset();          // never leave a rejected password in the box
        this.error.set(loginErrorMessage(err));
      },
    });
  }
}

/** Plain-words explanation of a failed sign-in */
export function loginErrorMessage(err: HttpErrorResponse): string {
  if (err.status === 401) return 'Incorrect username or password.';
  if (err.status === 429) {
    const seconds = Number(err.error?.retryAfter) || 900;
    const minutes = Math.ceil(seconds / 60);
    return `Too many failed sign-ins. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
  }
  if (err.status === 0) return "Can't reach the WildTrack server. Check that it is running, then try again.";
  return 'Signing in failed. Please try again.';
}