import { ChangeDetectionStrategy, Component } from '@angular/core';
import { VkCallout, VkDomainPage } from '@vk/ui';

/** Education microfrontend: scholarships, exams, marksheets. */
@Component({
  selector: 'vk-education',
  imports: [VkDomainPage, VkCallout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="education">
      <vk-callout tone="danger" heading="Scholarship scams">
        <p>No real scholarship asks for a "processing fee" or your bank password. Money is paid only through scholarships.gov.in or your state portal.</p>
      </vk-callout>
    </vk-domain-page>
  `,
})
export class EducationPage {}
