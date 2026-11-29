import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CatalogService, DOMAINS, LANGUAGES, BUILT_IN, LanguageService } from '@vk/core';
import { OutboxStore } from '@vk/state';
import { VkBar, VkIcon, VkPageHeader } from '@vk/ui';

interface RemoteStatus { name: string; ok: boolean | null; ms: number }

/**
 * Administration Portal microfrontend (assisted-service operators): live health of the API and of every
 * microfrontend in the federation manifest, knowledge-base coverage, and scam-report trends.
 */
@Component({
  selector: 'vk-admin',
  imports: [VkPageHeader, VkIcon, VkBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page wide">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="cog">
        <button type="button" class="pill-btn" (click)="refresh()"><vk-icon name="restart" /><span>Refresh</span></button>
      </vk-page-header>

      <div class="grid-auto">
        <div class="stat"><div class="value">{{ api() ? 'Online' : '…' }}</div><div class="label">API</div></div>
        <div class="stat"><div class="value">{{ api()?.ai?.enabled ? 'On' : 'Off (no key)' }}</div><div class="label">AI understanding</div></div>
        <div class="stat"><div class="value">{{ api()?.stt?.wispr ? 'Wispr Flow' : 'Browser (no key)' }}</div><div class="label">Speech-to-text</div></div>
        <div class="stat"><div class="value">{{ upCount() }} / {{ remotes().length }}</div><div class="label">Microfrontends reachable</div></div>
        <div class="stat"><div class="value">{{ outbox.pending() }}</div><div class="label">Queued offline submissions (this device)</div></div>
      </div>

      <section class="card" aria-labelledby="mfe">
        <h2 id="mfe">Microfrontend registry</h2>
        <p class="muted">From federation.manifest.json. Each remote is built and versioned on its own and loaded at runtime.</p>
        <div class="list block">
          @for (r of remotes(); track r.name) {
            <div class="list-row">
              <vk-icon [name]="r.ok === null ? 'clock' : r.ok ? 'circleCheck' : 'circleX'" />
              <span class="grow"><strong>{{ r.name }}</strong><span class="muted">{{ r.ok === null ? 'checking…' : r.ok ? r.ms + ' ms' : 'not reachable' }}</span></span>
              <span class="badge" [class.ok]="r.ok" [class.danger]="r.ok === false">{{ r.ok === null ? '…' : r.ok ? 'Up' : 'Down' }}</span>
            </div>
          }
        </div>
      </section>

      <section class="card" aria-labelledby="content">
        <h2 id="content">Knowledge base</h2>
        <div class="grid-auto block">
          <div class="stat"><div class="value">{{ catalog.services()?.services?.length ?? '…' }}</div><div class="label">Voice services (step-by-step)</div></div>
          <div class="stat"><div class="value">{{ catalog.allGuides().length }}</div><div class="label">Guides</div></div>
          <div class="stat"><div class="value">{{ catalog.domains()?.schemes?.length ?? '…' }}</div><div class="label">Schemes with eligibility rules</div></div>
          <div class="stat"><div class="value">{{ languages }} ({{ builtIn }} built-in)</div><div class="label">Languages</div></div>
        </div>
        <p class="muted block">Last verified: {{ catalog.domains()?.lastVerified }} · {{ catalog.domains()?.note }}</p>
      </section>

      <section class="card" aria-labelledby="reports">
        <h2 id="reports">Scam reports (since server start)</h2>
        <p class="muted">{{ reports()?.total ?? 0 }} total</p>
        <div class="block">
          @for (k of reportRows(); track k.label) { <vk-bar [label]="k.label" [value]="k.value" [max]="reportMax()" /> }
        </div>
      </section>
    </div>
  `,
})
export class AdminPage {
  protected readonly lang = inject(LanguageService);
  protected readonly catalog = inject(CatalogService);
  protected readonly outbox = inject(OutboxStore);
  protected readonly entry = DOMAINS.find((d) => d.id === 'admin')!;
  protected readonly languages = LANGUAGES.length;
  protected readonly builtIn = BUILT_IN.length;
  protected readonly api = signal<{ ok: boolean; ai: { enabled: boolean; model?: string }; stt?: { wispr: boolean } } | null>(null);
  protected readonly remotes = signal<RemoteStatus[]>([]);
  protected readonly reports = signal<{ total: number; byKind: Record<string, number> } | null>(null);
  protected readonly upCount = computed(() => this.remotes().filter((r) => r.ok).length);
  protected readonly reportRows = computed(() => Object.entries(this.reports()?.byKind ?? {}).map(([label, value]) => ({ label: label.replace(/-/g, ' '), value })));
  protected readonly reportMax = computed(() => Math.max(1, ...this.reportRows().map((r) => r.value)));

  constructor() {
    this.catalog.load();
    this.refresh();
  }

  protected async refresh() {
    fetch('/api/health').then((r) => r.json()).then((h) => this.api.set(h)).catch(() => this.api.set(null));
    fetch('/api/reports/summary').then((r) => r.json()).then((s) => this.reports.set(s)).catch(() => this.reports.set(null));
    const manifest: Record<string, string> = await fetch('/federation.manifest.json').then((r) => r.json()).catch(() => ({}));
    this.remotes.set(Object.keys(manifest).map((name) => ({ name, ok: null, ms: 0 })));
    await Promise.all(
      Object.entries(manifest).map(async ([name, url]) => {
        const t = performance.now();
        const ok = await fetch(url, { cache: 'no-store' }).then((r) => r.ok).catch(() => false);
        this.remotes.update((list) => list.map((r) => (r.name === name ? { name, ok, ms: Math.round(performance.now() - t) } : r)));
      }),
    );
  }
}
