import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LanguageService } from '@vk/core';
import { VkEmpty } from '@vk/ui';

/** Shown when a microfrontend can't be loaded (offline, or that remote is down). */
@Component({
  selector: 'vk-remote-error',
  imports: [RouterLink, VkEmpty],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-empty icon="wifiOff" [text]="lang.ui('moduleFailed')">
        <div class="row center">
          <button type="button" class="btn btn-primary" (click)="retry()">{{ lang.ui('retry') }}</button>
          <a class="btn btn-secondary" routerLink="/emergency">{{ lang.ui('emergency') }}</a>
        </div>
      </vk-empty>
    </div>
  `,
  styles: ['.center{justify-content:center;margin-top:12px}'],
})
export class RemoteErrorPage {
  protected readonly lang = inject(LanguageService);
  protected retry() {
    location.reload();
  }
}
