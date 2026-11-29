import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '@vk/core';
import { VkEmpty } from '@vk/ui';

@Component({
  selector: 'vk-not-found',
  imports: [RouterLink, VkEmpty],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-empty icon="circleHelp" [text]="lang.ui('notFound')">
        <a class="btn btn-primary" routerLink="/">{{ lang.ui('goHome') }}</a>
      </vk-empty>
    </div>
  `,
})
export class NotFoundPage {
  protected readonly lang = inject(LanguageService);
}
