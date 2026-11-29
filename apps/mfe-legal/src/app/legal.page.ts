import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { VkCallout, VkDomainPage, VkIcon } from '@vk/ui';

const TRIAGE = [
  { id: 'money', label: 'I lost money online or by phone', title: 'Act within the hour', body: 'Call 1930 now and report on cybercrime.gov.in. Then call your bank to block the card or UPI. Quick reports can freeze the money.', tel: '1930' },
  { id: 'danger', label: 'Someone is in danger now', title: 'Call 112', body: 'Emergency police, fire and ambulance. For women: 181. For children: 1098.', tel: '112' },
  { id: 'fir', label: 'Police will not register my complaint', title: 'Your right to an FIR', body: 'For a serious offence the police must register an FIR, at any station ("Zero FIR"). If refused, send the complaint in writing to the Superintendent of Police, or approach the magistrate. Free legal aid: 15100.', tel: '15100' },
  { id: 'product', label: 'A product or service cheated me', title: 'Consumer complaint', body: 'Call the National Consumer Helpline 1915 or complain on consumerhelpline.gov.in. If unresolved, file on e-Daakhil.', tel: '1915' },
  { id: 'lawyer', label: 'I need a lawyer but can’t pay', title: 'Free legal aid', body: 'Women, children, SC/ST, workers, people with disability and low-income families can get a free lawyer from the District Legal Services Authority. Call 15100.', tel: '15100' },
];

/** Legal Assistance microfrontend with a "what happened?" triage. Guidance, not legal advice. */
@Component({
  selector: 'vk-legal',
  imports: [VkDomainPage, VkCallout, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="legal">
      <section class="card" aria-labelledby="triage">
        <h2 id="triage">What happened?</h2>
        <div class="stack block">
          @for (t of triage; track t.id) {
            <button type="button" class="svc" [attr.aria-expanded]="open() === t.id" (click)="open.set(open() === t.id ? '' : t.id)">
              <span class="svc-icon"><vk-icon name="scale" /></span><span>{{ t.label }}</span>
            </button>
            @if (open() === t.id) {
              <vk-callout [tone]="t.id === 'money' || t.id === 'danger' ? 'danger' : 'info'" [heading]="t.title">
                <p>{{ t.body }}</p>
                <p><a [href]="'tel:' + t.tel"><vk-icon name="phone" /> Call {{ t.tel }}</a></p>
              </vk-callout>
            }
          }
        </div>
        <p class="muted block">This is general guidance about official channels, not legal advice.</p>
      </section>
    </vk-domain-page>
  `,
})
export class LegalPage {
  protected readonly triage = TRIAGE;
  protected readonly open = signal('');
}
