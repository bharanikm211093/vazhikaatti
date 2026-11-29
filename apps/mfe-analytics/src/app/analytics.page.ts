import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DOMAINS, LanguageService, domainById } from '@vk/core';
import { CitizenStore, SessionStore } from '@vk/state';
import { VkBar, VkCallout, VkEmpty, VkPageHeader } from '@vk/ui';

/**
 * Analytics microfrontend. Privacy-first: counts live only on this device (with consent) and are
 * never uploaded. It shows the same success metrics the platform tracks at scale (see the blueprint):
 * conversations, services answered, forms ready, tasks completed.
 */
@Component({
  selector: 'vk-analytics',
  imports: [VkPageHeader, VkBar, VkEmpty, VkCallout],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="chart" />
      @if (!session.consent().analytics) {
        <vk-callout tone="info" heading="Usage counting is off"><p>Turn on "Count my usage" in Sign in → Your consent to see insights.</p></vk-callout>
      }
      <div class="grid-2">
        <div class="stat"><div class="value">{{ n('voice:turn') }}</div><div class="label">Things you asked</div></div>
        <div class="stat"><div class="value">{{ services().total }}</div><div class="label">Services answered</div></div>
        <div class="stat"><div class="value">{{ n('form:ready') }}</div><div class="label">Forms ready</div></div>
        <div class="stat"><div class="value">{{ done() }} / {{ citizen.tasks().length }}</div><div class="label">Tasks completed</div></div>
      </div>
      <section class="card" aria-labelledby="by-service">
        <h2 id="by-service">Services you asked about</h2>
        <div class="block">
          @for (s of services().rows; track s.label) { <vk-bar [label]="s.label" [value]="s.value" [max]="services().max" /> }
          @empty { <vk-empty icon="chart" text="Nothing yet." /> }
        </div>
      </section>
      <section class="card" aria-labelledby="by-section">
        <h2 id="by-section">Sections you used</h2>
        <div class="block">
          @for (s of sections().rows; track s.label) { <vk-bar [label]="s.label" [value]="s.value" [max]="sections().max" /> }
          @empty { <vk-empty icon="chart" text="Nothing yet." /> }
        </div>
      </section>
    </div>
  `,
})
export class AnalyticsPage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  protected readonly session = inject(SessionStore);
  protected readonly entry = DOMAINS.find((d) => d.id === 'analytics')!;
  protected n(key: string) {
    return this.citizen.events()[key] ?? 0;
  }
  protected readonly done = computed(() => this.citizen.tasks().filter((t) => t.status === 'done').length);
  private group(prefix: string, label: (k: string) => string) {
    const rows = Object.entries(this.citizen.events())
      .filter(([k]) => k.startsWith(prefix))
      .map(([k, v]) => ({ label: label(k.slice(prefix.length)), value: v }))
      .sort((a, b) => b.value - a.value);
    return { rows, max: Math.max(1, ...rows.map((r) => r.value)), total: rows.reduce((s, r) => s + r.value, 0) };
  }
  protected readonly services = computed(() => this.group('service:', (k) => k.replace(/_/g, ' ')));
  protected readonly sections = computed(() => this.group('view:', (k) => this.lang.pick(domainById(k)?.name) || (k === 'home' ? this.lang.ui('home') : k)));
}
