import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { VkCallout, VkDomainPage, VkIcon } from '@vk/ui';

const SIGNS = [
  'They ask for a registration, training or uniform fee',
  'You got the offer without any interview',
  'Contact is only on WhatsApp or a personal number',
  'Salary is much higher than normal for the work',
  'They ask for your bank login, OTP or ATM card',
];

/** Employment microfrontend: job portals, apprenticeships, e-Shram, plus a job-offer safety check. */
@Component({
  selector: 'vk-employment',
  imports: [VkDomainPage, VkCallout, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="employment">
      <section class="card" aria-labelledby="job-check">
        <h2 id="job-check">Is this job offer safe?</h2>
        <p class="muted">Tick everything that is true about the offer.</p>
        <ul class="checklist">
          @for (s of signs; track s) {
            <li><button type="button" class="check" [attr.aria-pressed]="ticked().has(s)" (click)="toggle(s)"><span class="box"><vk-icon name="check" /></span><span class="doc">{{ s }}</span></button></li>
          }
        </ul>
        @if (ticked().size) {
          <div class="block">
            <vk-callout tone="danger" heading="High risk of fraud">
              <p>{{ ticked().size }} warning sign(s). Do not pay. Real employers never charge for a job. Report the number on cybercrime.gov.in or call 1930 if money was taken.</p>
            </vk-callout>
          </div>
        } @else {
          <p class="muted block">No warning signs ticked yet.</p>
        }
      </section>
    </vk-domain-page>
  `,
})
export class EmploymentPage {
  protected readonly signs = SIGNS;
  protected readonly ticked = signal(new Set<string>());
  protected toggle(s: string) {
    const next = new Set(this.ticked());
    if (next.has(s)) next.delete(s);
    else next.add(s);
    this.ticked.set(next);
  }
  protected readonly risky = computed(() => this.ticked().size > 0);
}
