import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VkCallout, VkDomainPage, VkIcon } from '@vk/ui';

/** Agriculture microfrontend: PM-KISAN, crop insurance, KCC, farmer pension. */
@Component({
  selector: 'vk-agriculture',
  imports: [VkDomainPage, VkCallout, VkIcon, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="agriculture">
      <vk-callout tone="info" heading="PM-KISAN money stopped?">
        <p>The usual reasons are eKYC not done, land records not seeded, or Aadhaar not linked to the bank. Say it in your language and get the exact fix.</p>
        <p><a routerLink="/voice" [queryParams]="{ ask: 'PM-KISAN money stopped' }"><vk-icon name="mic" /> Ask by voice</a></p>
      </vk-callout>
    </vk-domain-page>
  `,
})
export class AgriculturePage {}
