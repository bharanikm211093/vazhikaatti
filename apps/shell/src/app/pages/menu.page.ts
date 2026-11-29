import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore, SessionStore } from '@vk/state';
import { VkPageHeader, VkTile } from '@vk/ui';

/** Every section of the platform, grouped. On phones this is the "More" tab. */
@Component({
  selector: 'vk-menu',
  imports: [VkPageHeader, VkTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.ui('allServices')" icon="grid" />
      @for (g of groups(); track g.title) {
        <section>
          <h2 class="section-label">{{ g.title }}</h2>
          <div class="grid-2 grid-3-wide">
            @for (d of g.items; track d.id) {
              <vk-tile [label]="lang.pick(d.name)" [sub]="d.id === 'notifications' && citizen.unread() ? citizen.unread() + ' new' : lang.pick(d.blurb)" [icon]="d.icon" [link]="'/' + d.id" [tone]="d.id === 'fraud' ? 'danger' : 'brand'" />
            }
          </div>
        </section>
      }
      <vk-tile [label]="lang.ui('emergency')" [sub]="lang.ui('emergencySub')" icon="phone" link="/emergency" tone="danger" />
    </div>
  `,
})
export class MenuPage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  private readonly session = inject(SessionStore);
  protected readonly groups = computed(() => {
    const titles = { core: this.lang.ui('forYou'), service: this.lang.ui('browseByTopic'), citizen: this.lang.ui('tasks'), operator: this.lang.ui('settings') };
    return (['core', 'service', 'citizen', 'operator'] as const).map((g) => ({
      title: titles[g],
      items: DOMAINS.filter((d) => d.group === g && (d.id !== 'admin' || this.session.isOperator())),
    }));
  });
}
