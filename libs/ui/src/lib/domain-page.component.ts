import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { CatalogService, LanguageService, domainById, type Guide } from '@vk/core';
import { VkPageHeader } from './components';
import { VkGuideCard, GUIDE_LABELS_EN, type GuideLabels } from './guide-card.component';
import { VkIcon } from './icon.component';

/**
 * Citizen assistance component: the standard page for a service domain (certificates, land, health…).
 * Header and intro, an optional domain-specific tool (content projection), then every guide as a card.
 */
@Component({
  selector: 'vk-domain-page',
  imports: [VkPageHeader, VkGuideCard, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="title()" [subtitle]="blurb()" [icon]="icon()" />
      @if (content(); as c) {
        <p class="intro">{{ c.intro }}</p>
      }
      <ng-content />
      @if (catalog.error()) {
        <p class="callout danger"><vk-icon name="wifiOff" />{{ lang.ui('moduleFailed') }}</p>
      }
      @for (g of guides(); track g.id) {
        <vk-guide-card [guide]="g" [labels]="labels()" />
      } @empty {
        @if (!catalog.domains()) { <p class="muted">{{ lang.ui('loadingModule') }}</p> }
      }
      <p class="muted note"><vk-icon name="info" />{{ lang.ui('sample') }}</p>
    </div>
  `,
  styles: [`
    .intro { color: var(--text-2); font-size: var(--fs-m); }
    .note { display: flex; gap: 6px; align-items: flex-start; } .note .icon { width: 14px; height: 14px; margin-top: 3px; }
  `],
})
export class VkDomainPage {
  readonly domain = input.required<string>();
  /** guides from another data key (e.g. "identity" inside Government Services) */
  readonly dataKey = input<string>('');
  protected readonly catalog = inject(CatalogService);
  protected readonly lang = inject(LanguageService);

  protected readonly entry = computed(() => domainById(this.domain()));
  protected readonly title = computed(() => this.lang.pick(this.entry()?.name));
  protected readonly blurb = computed(() => this.lang.pick(this.entry()?.blurb));
  protected readonly icon = computed(() => this.entry()?.icon ?? 'info');
  protected readonly content = computed(() => this.catalog.domain(this.dataKey() || this.domain()));
  protected readonly guides = computed<Guide[]>(() => this.content()?.guides ?? []);
  protected readonly labels = computed<GuideLabels>(() => ({ ...GUIDE_LABELS_EN, askByVoice: this.lang.ui('askByVoice'), officialSource: this.lang.ui('officialSource') }));

  constructor() {
    this.catalog.load();
  }
}
