import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CatalogService, DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore, OutboxStore } from '@vk/state';
import { VkCallout, VkField, VkIcon, VkPageHeader } from '@vk/ui';

type Verdict = { tone: 'ok' | 'danger' | 'warn'; title: string; body: string };

const KINDS = [
  { value: 'fake-website', label: 'Fake website' },
  { value: 'agent-overcharge', label: 'Agent asked for money' },
  { value: 'fake-call', label: 'Fake call / OTP' },
  { value: 'job', label: 'Job offer' },
  { value: 'scholarship', label: 'Scholarship' },
  { value: 'loan', label: 'Loan' },
  { value: 'land', label: 'Land / property' },
  { value: 'other', label: 'Other' },
];

/**
 * Fraud Protection Center microfrontend: check a website address, learn scam patterns,
 * and report a scam. Reports work offline: they are queued and sent with Background Sync.
 */
@Component({
  selector: 'vk-fraud',
  imports: [ReactiveFormsModule, VkPageHeader, VkCallout, VkField, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="shieldAlert" tone="danger" />

      <vk-callout tone="danger" heading="Lost money just now?">
        <p>Call <a href="tel:1930"><strong>1930</strong></a> immediately and report on cybercrime.gov.in. Quick reports can freeze the money.</p>
      </vk-callout>

      <section class="card" aria-labelledby="check-site">
        <h2 id="check-site">Is this website official?</h2>
        <div class="block">
          <vk-field label="Paste or type the website address" controlId="url">
            <input id="url" class="input" type="url" inputmode="url" placeholder="https://..." [value]="url()" (input)="url.set($any($event.target).value)" />
          </vk-field>
        </div>
        @if (verdict(); as v) {
          <div class="block"><vk-callout [tone]="v.tone" [heading]="v.title"><p>{{ v.body }}</p></vk-callout></div>
        }
      </section>

      <section aria-labelledby="patterns">
        <h2 class="section-label" id="patterns">Common scams</h2>
        <div class="stack">
          @for (s of scams(); track s.id) {
            <details class="card scam">
              <summary><vk-icon name="alert" /><span>{{ s.title }}</span></summary>
              <ul>@for (sign of s.signs; track sign) { <li>{{ sign }}</li> }</ul>
              <p class="do"><vk-icon name="shield" />{{ s.doThis }}</p>
            </details>
          }
        </div>
      </section>

      <form class="card" [formGroup]="report" (ngSubmit)="send()" novalidate aria-labelledby="report-title">
        <h2 id="report-title">Report a scam</h2>
        <p class="muted">Helps warn others. No name or phone number needed. Works offline: it is sent when you are back online.</p>
        <div class="block">
          <div class="field-group">
            <span class="field-label" id="kind-label">What kind?</span>
            <div class="choice-row" role="radiogroup" aria-labelledby="kind-label">
              @for (k of kinds; track k.value) {
                <button type="button" role="radio" class="choice" [attr.aria-checked]="report.value.kind === k.value" (click)="report.patchValue({ kind: k.value })">{{ k.label }}</button>
              }
            </div>
          </div>
          <vk-field label="Website, phone number or place" controlId="where" help="Optional">
            <input id="where" class="input" formControlName="where" maxlength="300" />
          </vk-field>
          <vk-field label="What happened?" controlId="note" help="Optional, up to 600 characters">
            <textarea id="note" class="textarea" formControlName="note" maxlength="600"></textarea>
          </vk-field>
        </div>
        <div class="actions"><button type="submit" class="btn btn-primary" [disabled]="report.invalid || sending()"><vk-icon name="flag" /><span>Send report</span></button></div>
        @if (sent()) {
          <p class="block" role="status">
            @if (sent() === 'sent') { <span class="badge ok"><vk-icon name="check" />Report sent. Thank you.</span> }
            @else { <span class="badge warn"><vk-icon name="clock" />Saved. It will be sent when you're online ({{ outbox.pending() }} waiting).</span> }
          </p>
        }
      </form>
    </div>
  `,
  styles: [`
    .scam summary { display: flex; align-items: center; gap: 8px; font-weight: 700; cursor: pointer; min-height: 32px; list-style: none; }
    .scam summary .icon { color: var(--danger); width: 18px; height: 18px; }
    .scam ul { margin: 10px 0 0; padding-left: 20px; color: var(--text-2); font-size: var(--fs-m); }
    .do { display: flex; gap: 8px; margin-top: 10px; padding: 10px; border-radius: var(--r-s); background: var(--success-soft); color: var(--success); font-weight: 650; font-size: var(--fs-m); }
    .do .icon { width: 18px; height: 18px; flex: none; }
  `],
})
export class FraudPage {
  protected readonly lang = inject(LanguageService);
  protected readonly outbox = inject(OutboxStore);
  private readonly catalog = inject(CatalogService);
  private readonly citizen = inject(CitizenStore);
  private readonly fb = inject(FormBuilder);
  protected readonly entry = DOMAINS.find((d) => d.id === 'fraud')!;
  protected readonly kinds = KINDS;
  protected readonly url = signal('');
  protected readonly sending = signal(false);
  protected readonly sent = signal<'' | 'sent' | 'queued'>('');
  protected readonly scams = computed(() => this.catalog.domains()?.scams ?? []);

  protected readonly report = this.fb.nonNullable.group({
    kind: ['', Validators.required],
    where: ['', Validators.maxLength(300)],
    note: ['', Validators.maxLength(600)],
  });

  protected readonly verdict = computed<Verdict | null>(() => {
    const raw = this.url().trim();
    if (!raw) return null;
    let host: string;
    let https = true;
    try {
      const u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
      host = u.hostname.toLowerCase();
      https = u.protocol === 'https:';
    } catch {
      return { tone: 'warn', title: 'That is not a valid address', body: 'Check the spelling. Official sites usually end in .gov.in or .nic.in.' };
    }
    const official = (this.catalog.domains()?.officialDomains ?? ['gov.in', 'nic.in']).some((d) => host === d || host.endsWith('.' + d));
    const lookalike = /(gov|govt|sarkari|yojana|pmkisan|aadhaar|uidai|ayushman|scholarship)/.test(host) && !official;
    if (official && https) return { tone: 'ok', title: 'Looks official', body: `${host} is on the official domain list. Still never share OTPs or pay agents.` };
    if (official && !https) return { tone: 'warn', title: 'Official name, but not secure', body: 'The address starts with http:// instead of https://. Type the address yourself instead of using this link.' };
    if (lookalike) return { tone: 'danger', title: 'Probably fake', body: `${host} uses government words but is not a government domain. Do not enter Aadhaar, bank details or OTPs here.` };
    return { tone: 'warn', title: 'Not a government website', body: `${host} is not on our official list. It may be a private site: never pay for a free government service.` };
  });

  constructor() {
    this.catalog.load();
  }

  protected async send() {
    if (this.report.invalid) return;
    this.sending.set(true);
    const result = await this.outbox.post('/api/reports', this.report.getRawValue());
    this.sending.set(false);
    this.sent.set(result);
    this.citizen.track('fraud:report');
    this.citizen.notify({ kind: 'fraud', title: 'Scam report', body: result === 'sent' ? 'Your report was sent.' : 'Your report will be sent when you are online.', link: '/fraud' });
    this.report.reset({ kind: '', where: '', note: '' });
  }
}
