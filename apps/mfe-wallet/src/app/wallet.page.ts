import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore } from '@vk/state';
import { VkCallout, VkIcon, VkPageHeader } from '@vk/ui';

const COMMON = ['Aadhaar', 'Ration card', 'Voter ID', 'PAN card', 'Bank passbook', 'Birth certificate', 'Income certificate', 'Community certificate', 'Land records (patta)', 'Passport-size photos', 'School / marksheet', 'Disability certificate'];

/**
 * Document Wallet microfrontend: which documents you have, and which ones your open tasks still need.
 * It stores names only (never copies of documents). Official digital copies live in DigiLocker.
 */
@Component({
  selector: 'vk-wallet',
  imports: [VkPageHeader, VkIcon, VkCallout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="wallet" />

      @if (needed().length) {
        <section class="card" aria-labelledby="needed">
          <h2 id="needed">Needed for your tasks</h2>
          <p class="muted">{{ missing().length }} still missing</p>
          <ul class="checklist block">
            @for (d of needed(); track d) {
              <li><button type="button" class="check" [attr.aria-pressed]="!!citizen.documents()[d]" (click)="citizen.setDocument(d, !citizen.documents()[d])"><span class="box"><vk-icon name="check" /></span><span class="doc">{{ d }}</span></button></li>
            }
          </ul>
        </section>
      }

      <section class="card" aria-labelledby="have">
        <h2 id="have">Documents I have</h2>
        <p class="muted">{{ ownedCommon() }} of {{ common.length }} common documents</p>
        <ul class="checklist block">
          @for (d of common; track d) {
            <li><button type="button" class="check" [attr.aria-pressed]="!!citizen.documents()[d]" (click)="citizen.setDocument(d, !citizen.documents()[d])"><span class="box"><vk-icon name="check" /></span><span class="doc">{{ d }}</span></button></li>
          }
        </ul>
      </section>

      <vk-callout tone="info" heading="Official digital copies: DigiLocker">
        <p>Aadhaar, PAN, driving licence, marksheets and many certificates can be fetched free in DigiLocker and are valid like originals.</p>
        <p><a href="https://www.digilocker.gov.in" target="_blank" rel="noopener noreferrer"><vk-icon name="link" /> Open DigiLocker</a></p>
      </vk-callout>
      <p class="muted">We save only which documents you have, on this phone. We never store copies or numbers.</p>
    </div>
  `,
})
export class WalletPage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  protected readonly entry = DOMAINS.find((d) => d.id === 'wallet')!;
  protected readonly common = COMMON;
  protected readonly needed = computed(() => [...new Set(this.citizen.activeTasks().flatMap((t) => t.documents))]);
  protected readonly missing = computed(() => this.needed().filter((d) => !this.citizen.documents()[d]));
  protected readonly ownedCommon = computed(() => COMMON.filter((d) => this.citizen.documents()[d]).length);
}
