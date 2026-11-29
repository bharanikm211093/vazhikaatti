import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CatalogService, DOMAINS, LanguageService } from '@vk/core';
import { VkGuideCard, VkIcon, VkPageHeader, GUIDE_LABELS_EN } from '@vk/ui';

/** Government Services microfrontend: search every guide across every domain (including identity documents). */
@Component({
  selector: 'vk-services',
  imports: [FormsModule, VkPageHeader, VkGuideCard, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="grid" />
      <div class="search">
        <vk-icon name="search" />
        <label class="sr-only" for="q">Search services</label>
        <input id="q" class="input" type="search" placeholder="Search: birth, pension, PAN, FIR, GST…" [ngModel]="query()" (ngModelChange)="query.set($event)" />
      </div>
      <div class="chips" role="group" aria-label="Filter by topic">
        <button type="button" class="chip" [class.yes]="!filter()" (click)="filter.set('')">All</button>
        @for (f of filters(); track f.id) {
          <button type="button" class="chip" [class.yes]="filter() === f.id" (click)="filter.set(f.id)">{{ f.label }}</button>
        }
      </div>
      <p class="muted" role="status">{{ results().length }} result(s)</p>
      @for (g of results(); track g.domain + g.id) {
        <vk-guide-card [guide]="g" [labels]="labels()" />
      }
    </div>
  `,
  styles: ['.search{position:relative} .search .icon{position:absolute;left:12px;top:13px;width:18px;height:18px;color:var(--text-3)} .search .input{padding-left:38px}'],
})
export class ServicesPage {
  protected readonly lang = inject(LanguageService);
  private readonly catalog = inject(CatalogService);
  protected readonly entry = DOMAINS.find((d) => d.id === 'services')!;
  protected readonly query = signal('');
  protected readonly filter = signal('');
  protected readonly labels = computed(() => ({ ...GUIDE_LABELS_EN, askByVoice: this.lang.ui('askByVoice'), officialSource: this.lang.ui('officialSource') }));
  protected readonly filters = computed(() => {
    const keys = Object.keys(this.catalog.domains()?.domains ?? {});
    return keys.map((id) => ({ id, label: id === 'identity' ? 'ID documents' : this.lang.pick(DOMAINS.find((d) => d.id === id)?.name) || id }));
  });
  protected readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    return this.catalog
      .allGuides()
      .filter((g) => !this.filter() || g.domain === this.filter())
      .filter((g) => !q || [g.title, g.summary, ...(g.documents ?? []), g.where ?? ''].join(' ').toLowerCase().includes(q));
  });
  constructor() {
    this.catalog.load();
  }
}
