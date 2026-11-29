import { ChangeDetectionStrategy, Component } from '@angular/core';
import { VkCallout, VkDomainPage } from '@vk/ui';

/** Healthcare microfrontend: Ayushman card, 70+ cover, maternity benefit, ABHA. */
@Component({
  selector: 'vk-healthcare',
  imports: [VkDomainPage, VkCallout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="healthcare">
      <vk-callout tone="ok" heading="Ayushman card is free">
        <p>Making or printing the card costs nothing. At an empanelled hospital, treatment under the scheme is cashless. Helpline: 14555.</p>
      </vk-callout>
    </vk-domain-page>
  `,
})
export class HealthcarePage {}
