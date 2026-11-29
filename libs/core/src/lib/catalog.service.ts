import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import type { DomainContent, DomainsData, Guide } from './models';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type ServicesData = { languageCodes: string[]; lastVerified: string; questions: Record<string, any>; services: any[] };

/**
 * Loads the two knowledge files once and shares them across microfrontends:
 * - services.json: the step-by-step conversation knowledge base (voice assistant)
 * - domains.json: guides, schemes, scam patterns and official domains for every topic
 * Both are cached by the service worker, so they work offline after the first visit.
 */
@Injectable({ providedIn: 'root' })
export class CatalogService {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  readonly services = signal<ServicesData | null>(null);
  readonly domains = signal<DomainsData | null>(null);
  readonly error = signal<string | null>(null);
  private loading: Promise<void> | null = null;

  readonly allGuides = computed<(Guide & { domain: string })[]>(() => {
    const d = this.domains();
    if (!d) return [];
    return Object.values(d.domains).flatMap((dc) => dc.guides.map((g) => ({ ...g, domain: dc.id })));
  });

  load(): Promise<void> {
    if (!this.browser) return Promise.resolve();
    this.loading ??= Promise.all([
      fetch('/data/services.json').then((r) => r.json()),
      fetch('/data/domains.json').then((r) => r.json()),
    ])
      .then(([s, d]) => {
        this.services.set(s);
        this.domains.set(d);
      })
      .catch((e) => {
        this.error.set(String(e?.message || e));
        this.loading = null;
      });
    return this.loading;
  }

  domain(id: string): DomainContent | undefined {
    return this.domains()?.domains[id];
  }
}
