import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { LanguageService } from '@vk/core';
import { CitizenStore, SessionStore } from '@vk/state';
import { VkCallout, VkField, VkIcon, VkPageHeader, VkSwitch } from '@vk/ui';

/**
 * Authentication microfrontend. The prototype supports a local, on-device profile (no server account,
 * no password). Phone OTP and DigiLocker sign-in plug into the same SessionStore API once keys exist.
 */
@Component({
  selector: 'vk-auth',
  imports: [ReactiveFormsModule, VkPageHeader, VkField, VkIcon, VkSwitch, VkCallout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="session.signedIn() ? lang.ui('signedInAs', { name: session.displayName() }) : lang.ui('signIn')" subtitle="Your profile, consent and privacy" icon="user" />

      @if (!session.signedIn()) {
        <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
          <h2>Create a profile on this phone</h2>
          <p class="muted">No password, no OTP. It only helps us fill your forms faster. You can delete it any time.</p>
          <div class="block">
            <vk-field label="Your name" controlId="name" [error]="err('name')">
              <input id="name" class="input" formControlName="name" autocomplete="name" [attr.aria-invalid]="!!err('name')" aria-describedby="name-error" />
            </vk-field>
            <vk-field label="State" controlId="state" [error]="err('state')">
              <input id="state" class="input" formControlName="state" autocomplete="address-level1" [attr.aria-invalid]="!!err('state')" />
            </vk-field>
            <vk-field label="District" controlId="district" help="Optional">
              <input id="district" class="input" formControlName="district" autocomplete="address-level2" />
            </vk-field>
            <div class="field-group">
              <span class="field-label" id="role-label">I am</span>
              <div class="choice-row" role="radiogroup" aria-labelledby="role-label">
                <button type="button" role="radio" class="choice" [attr.aria-checked]="form.value.role === 'citizen'" (click)="form.patchValue({ role: 'citizen' })">A citizen</button>
                <button type="button" role="radio" class="choice" [attr.aria-checked]="form.value.role === 'operator'" (click)="form.patchValue({ role: 'operator' })">Helping others (CSC / Asha / volunteer)</button>
              </div>
            </div>
          </div>
          <div class="actions"><button type="submit" class="btn btn-primary"><vk-icon name="logIn" /><span>{{ lang.ui('signIn') }}</span></button></div>
        </form>

        <section class="card">
          <h2>Other ways to sign in</h2>
          <div class="list block">
            <div class="list-row"><vk-icon name="phone" /><span class="grow"><strong>Mobile OTP</strong><span class="muted">Key not set in this prototype</span></span><span class="badge">Coming soon</span></div>
            <div class="list-row"><vk-icon name="wallet" /><span class="grow"><strong>DigiLocker</strong><span class="muted">Needs DigiLocker partner keys</span></span><span class="badge">Coming soon</span></div>
          </div>
        </section>
      } @else {
        <section class="card">
          <h2>{{ session.user()?.name }}</h2>
          <p class="muted">{{ session.user()?.district }}{{ session.user()?.district ? ', ' : '' }}{{ session.user()?.state }} · {{ session.isOperator() ? 'Assisted-service operator' : 'Citizen' }}</p>
          <div class="actions">
            <button type="button" class="btn btn-secondary" (click)="session.signOut()"><vk-icon name="logOut" /><span>Sign out</span></button>
            @if (next()) { <button type="button" class="btn btn-primary" (click)="go()"><vk-icon name="chevron" /><span>Continue</span></button> }
          </div>
        </section>
      }

      <section class="card" aria-labelledby="consent">
        <h2 id="consent">Your consent</h2>
        <div class="block stack">
          <vk-switch label="Remember my answers" hint="Used to suggest schemes and fill forms. Stays on this phone." [checked]="session.consent().personalise" (checkedChange)="session.setConsent({ personalise: $event })" />
          <vk-switch label="Count my usage" hint="Private counts for the Insights page. Never uploaded." [checked]="session.consent().analytics" (checkedChange)="session.setConsent({ analytics: $event })" />
        </div>
      </section>

      <vk-callout tone="info" heading="Your privacy">
        <p>Your profile, tasks and documents list stay in this browser. We never ask for Aadhaar numbers, OTPs or bank details by voice.</p>
        <p><button type="button" class="text-btn" (click)="wipe()"><vk-icon name="trash" />Delete everything on this phone</button></p>
      </vk-callout>
    </div>
  `,
})
export class AuthPage {
  /** ?next=/admin after sign-in */
  readonly next = input<string>('');
  protected readonly lang = inject(LanguageService);
  protected readonly session = inject(SessionStore);
  private readonly citizen = inject(CitizenStore);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  protected submitted = false;

  protected readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    state: ['', [Validators.required, Validators.maxLength(40)]],
    district: ['', [Validators.maxLength(40)]],
    role: ['citizen' as 'citizen' | 'operator'],
  });

  protected err(name: 'name' | 'state') {
    const c = this.form.controls[name];
    if (!(this.submitted || c.touched) || c.valid) return '';
    return c.errors?.['required'] ? 'Please fill this in' : 'Too long';
  }

  protected submit() {
    this.submitted = true;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.session.signInLocal(this.form.getRawValue());
    this.citizen.track('auth:signin');
    this.go();
  }

  protected go() {
    const target = this.next();
    if (target && target.startsWith('/')) this.router.navigateByUrl(target);
  }

  protected wipe() {
    if (!confirm('Delete your profile, tasks, reminders and documents list from this phone? This cannot be undone.')) return;
    this.citizen.clearAll();
    this.session.signOut();
  }
}
