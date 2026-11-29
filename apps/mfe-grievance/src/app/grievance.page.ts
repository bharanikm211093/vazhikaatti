import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore, SessionStore } from '@vk/state';
import { VkField, VkIcon, VkPageHeader, useCopy } from '@vk/ui';

/**
 * Grievance Portal microfrontend: turns "my work is stuck" into a clear, polite complaint letter
 * addressed to the right office, ready to copy into CPGRAMS / the state portal or print. Drafts are saved offline.
 */
@Component({
  selector: 'vk-grievance',
  imports: [ReactiveFormsModule, VkPageHeader, VkField, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="megaphone" />
      <form class="card" [formGroup]="form" (ngSubmit)="generate()" novalidate>
        <h2>Tell us what happened</h2>
        <div class="block">
          <vk-field label="Which office or department?" controlId="office" help="For example: Taluk office, Madurai / PM-KISAN cell" [error]="err('office')">
            <input id="office" class="input" formControlName="office" [attr.aria-invalid]="!!err('office')" />
          </vk-field>
          <vk-field label="What did you apply for?" controlId="service" [error]="err('service')">
            <input id="service" class="input" formControlName="service" [attr.aria-invalid]="!!err('service')" />
          </vk-field>
          <vk-field label="Application / reference number" controlId="ref" help="Optional, but it speeds things up">
            <input id="ref" class="input" formControlName="ref" />
          </vk-field>
          <vk-field label="When did you apply?" controlId="date" help="Optional">
            <input id="date" class="input" type="date" formControlName="date" />
          </vk-field>
          <vk-field label="What went wrong?" controlId="problem" help="Plain words are fine. At least 20 characters." [error]="err('problem')">
            <textarea id="problem" class="textarea" formControlName="problem" [attr.aria-invalid]="!!err('problem')"></textarea>
          </vk-field>
          <vk-field label="What do you want them to do?" controlId="ask" [error]="err('ask')">
            <input id="ask" class="input" formControlName="ask" placeholder="Issue my certificate / release the payment" [attr.aria-invalid]="!!err('ask')" />
          </vk-field>
        </div>
        <div class="actions"><button type="submit" class="btn btn-primary"><vk-icon name="pen" /><span>Write my complaint</span></button></div>
      </form>

      @if (letter()) {
        <article class="card" [class.print-me]="printing()" aria-labelledby="letter-title">
          <h2 id="letter-title">Your complaint</h2>
          <pre class="letter">{{ letter() }}</pre>
          <div class="actions no-print">
            <button type="button" class="btn btn-secondary" (click)="copy.copy(letter())"><vk-icon [name]="copy.copied() ? 'check' : 'copy'" /><span>{{ copy.copied() ? 'Copied' : 'Copy' }}</span></button>
            <button type="button" class="btn btn-secondary" (click)="print()"><vk-icon name="printer" /><span>Print</span></button>
            <button type="button" class="btn btn-secondary" (click)="save()"><vk-icon name="download" /><span>Save draft</span></button>
            <a class="btn btn-primary" href="https://pgportal.gov.in" target="_blank" rel="noopener noreferrer"><vk-icon name="link" /><span>Open CPGRAMS</span></a>
          </div>
          <p class="muted no-print">If there is no reply in 30 days, file again as an appeal, or ask under RTI why the application is pending.</p>
        </article>
      }

      @if (citizen.drafts().length) {
        <section aria-labelledby="drafts">
          <h2 class="section-label" id="drafts">Saved drafts</h2>
          <div class="list">
            @for (d of citizen.drafts(); track d.id) {
              <div class="list-row">
                <vk-icon name="files" />
                <span class="grow"><strong>{{ d.title }}</strong><span class="muted">{{ d.at.slice(0, 10) }}</span></span>
                <button type="button" class="icon-btn" aria-label="Copy draft" (click)="copy.copy(d.body)"><vk-icon name="copy" /></button>
                <button type="button" class="icon-btn" aria-label="Delete draft" (click)="citizen.deleteDraft(d.id)"><vk-icon name="trash" /></button>
              </div>
            }
          </div>
        </section>
      }
    </div>
  `,
  styles: ['.letter{white-space:pre-wrap;font:inherit;font-size:var(--fs-m);background:var(--surface-2);padding:14px;border-radius:var(--r-s);margin:12px 0 0;overflow-wrap:anywhere} .actions .btn-primary{grid-column:auto}'],
})
export class GrievancePage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  private readonly session = inject(SessionStore);
  private readonly fb = inject(FormBuilder);
  protected readonly entry = DOMAINS.find((d) => d.id === 'grievance')!;
  protected readonly copy = useCopy();
  protected readonly printing = signal(false);
  private readonly submitted = signal(false);
  private readonly generatedAt = signal(0);

  protected readonly form = this.fb.nonNullable.group({
    office: ['', [Validators.required, Validators.maxLength(120)]],
    service: ['', [Validators.required, Validators.maxLength(120)]],
    ref: ['', Validators.maxLength(60)],
    date: [''],
    problem: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(1500)]],
    ask: ['', [Validators.required, Validators.maxLength(200)]],
  });
  private readonly value = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  protected readonly letter = computed(() => {
    if (!this.generatedAt()) return '';
    const v = { ...this.form.getRawValue(), ...this.value() };
    const user = this.session.user();
    const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
    return [
      `To`,
      `The Officer in charge,`,
      `${v.office}`,
      ``,
      `Date: ${today}`,
      ``,
      `Subject: Request for action on my application for ${v.service}${v.ref ? ` (Ref. ${v.ref})` : ''}`,
      ``,
      `Respected Sir / Madam,`,
      ``,
      `I applied for ${v.service}${v.date ? ` on ${new Date(v.date).toLocaleDateString('en-IN')}` : ''}${v.ref ? `, reference number ${v.ref}` : ''}.`,
      `${v.problem.trim()}`,
      ``,
      `I kindly request you to ${v.ask.trim().replace(/^to /i, '')}. I have attached copies of my application and documents. Please let me know if anything more is needed from my side.`,
      ``,
      `Thank you.`,
      ``,
      `Yours faithfully,`,
      `${user?.name || '(Your name)'}`,
      `${[user?.district, user?.state].filter(Boolean).join(', ') || '(Your address)'}`,
      `(Mobile number)`,
    ].join('\n');
  });

  protected err(name: 'office' | 'service' | 'problem' | 'ask') {
    const c = this.form.controls[name];
    if (!(this.submitted() || c.touched) || c.valid) return '';
    if (c.errors?.['required']) return 'Please fill this in';
    if (c.errors?.['minlength']) return 'Please add a little more detail';
    return 'Too long';
  }

  protected generate() {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.generatedAt.set(Date.now());
    this.citizen.track('grievance:draft');
  }
  protected save() {
    this.citizen.saveDraft({ title: `${this.form.getRawValue().service} — ${this.form.getRawValue().office}`, body: this.letter() });
  }
  protected print() {
    this.printing.set(true);
    requestAnimationFrame(() => {
      window.print();
      this.printing.set(false);
    });
  }
}
