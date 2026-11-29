import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { HELPLINES, LanguageService, helplineName } from '@vk/core';
import { CitizenStore } from '@vk/state';
import { VkChecklist, VkIcon, VkPageHeader } from '@vk/ui';

/**
 * Emergency offline mode. Everything here is bundled in the shell and cached by the service worker:
 * national helplines (tap to call) and the document checklists of the citizen's open tasks.
 */
@Component({
  selector: 'vk-emergency',
  imports: [VkIcon, VkPageHeader, VkChecklist],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.ui('emergency')" [subtitle]="lang.ui('emergencySub')" icon="phone" tone="danger" />
      <ul class="lines" role="list">
        @for (h of helplines; track h.number) {
          <li>
            <a class="line" [href]="'tel:' + h.number">
              <span class="svc-icon" [class.danger]="h.number === '112' || h.number === '1930'"><vk-icon [name]="h.icon" /></span>
              <span class="grow"><strong>{{ h.number }}</strong><span>{{ name(h) }}</span></span>
              <span class="call"><vk-icon name="phone" />{{ lang.ui('call') }}</span>
            </a>
          </li>
        }
      </ul>
      @for (t of citizen.activeTasks(); track t.id) {
        <section class="card">
          <h2>{{ t.title }}</h2>
          <p class="muted">{{ t.nextStep }}</p>
          <div class="block"><vk-checklist [items]="t.documents" /></div>
        </section>
      }
    </div>
  `,
  styles: [`
    .lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
    .line { display: flex; align-items: center; gap: 12px; padding: 12px; border: 1px solid var(--border); border-radius: var(--r-m); background: var(--surface); color: var(--text); text-decoration: none; min-height: 64px; }
    .line:hover { border-color: var(--brand-line); }
    .grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
    .grow strong { font-size: var(--fs-l); letter-spacing: .02em; }
    .grow span { font-size: var(--fs-s); color: var(--text-2); }
    .call { display: inline-flex; align-items: center; gap: 6px; padding: 8px 12px; border-radius: var(--r-pill); background: var(--brand); color: var(--on-brand); font-weight: 750; font-size: var(--fs-s); }
    .call .icon { width: 16px; height: 16px; }
  `],
})
export class EmergencyPage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  protected readonly helplines = HELPLINES;
  protected name = (h: (typeof HELPLINES)[number]) => helplineName(h, this.lang.code());
}
