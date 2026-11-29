import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VkCallout, VkDomainPage, VkIcon } from '@vk/ui';

/** Certificates microfrontend: birth, death, income, caste, residence, legal heir, marriage. */
@Component({
  selector: 'vk-certificates',
  imports: [VkDomainPage, VkCallout, VkIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="certificates">
      <vk-callout tone="info" heading="Fastest way: just say it">
        <p>Say "my baby was born at home last month" and the voice assistant asks only what it still needs, then prepares the form.</p>
        <p><a routerLink="/voice" [queryParams]="{ ask: 'I need a birth certificate' }"><vk-icon name="mic" /> Start with the birth certificate</a></p>
      </vk-callout>
    </vk-domain-page>
  `,
})
export class CertificatesPage {}
