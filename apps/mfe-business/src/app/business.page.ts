import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { VkCallout, VkDomainPage } from '@vk/ui';

type Answer = 'yes' | 'no' | '';
interface Q { id: 'food' | 'big' | 'interstate' | 'shop'; text: string }
const QUESTIONS: Q[] = [
  { id: 'food', text: 'Do you make, sell or serve food?' },
  { id: 'big', text: 'Will yearly sales cross ₹20 lakh (services) or ₹40 lakh (goods)?' },
  { id: 'interstate', text: 'Will you sell to other states or on e-commerce sites?' },
  { id: 'shop', text: 'Do you run a shop or premises in a town or city?' },
];

/** Business microfrontend with a "which registrations do I need?" helper. */
@Component({
  selector: 'vk-business',
  imports: [VkDomainPage, VkCallout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="business">
      <section class="card" aria-labelledby="reg-help">
        <h2 id="reg-help">Which registrations do I need?</h2>
        @for (q of questions; track q.id) {
          <div class="block">
            <p class="field-label" [id]="'q-' + q.id">{{ q.text }}</p>
            <div class="choice-row" role="radiogroup" [attr.aria-labelledby]="'q-' + q.id">
              <button type="button" class="choice" role="radio" [attr.aria-checked]="answers()[q.id] === 'yes'" (click)="set(q.id, 'yes')">Yes</button>
              <button type="button" class="choice" role="radio" [attr.aria-checked]="answers()[q.id] === 'no'" (click)="set(q.id, 'no')">No</button>
            </div>
          </div>
        }
        <div class="block">
          <vk-callout tone="info" heading="You likely need">
            @for (r of needed(); track r) { <p>• {{ r }}</p> }
          </vk-callout>
        </div>
      </section>
    </vk-domain-page>
  `,
})
export class BusinessPage {
  protected readonly questions = QUESTIONS;
  protected readonly answers = signal<Record<Q['id'], Answer>>({ food: '', big: '', interstate: '', shop: '' });
  protected set(id: Q['id'], v: Answer) {
    this.answers.update((a) => ({ ...a, [id]: v }));
  }
  protected readonly needed = computed(() => {
    const a = this.answers();
    const list = ['Udyam registration (free, unlocks MSME benefits and MUDRA loans)'];
    if (a.food === 'yes') list.push('FSSAI food registration or licence (FoSCoS)');
    if (a.big === 'yes' || a.interstate === 'yes') list.push('GST registration (gst.gov.in)');
    if (a.shop === 'yes') list.push('Trade licence from your municipality, and shop registration as per state rules');
    return list;
  });
}
