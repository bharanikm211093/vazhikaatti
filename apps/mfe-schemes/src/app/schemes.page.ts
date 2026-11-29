import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CatalogService, DOMAINS, LanguageService, evaluateSchemes, type Fact, type Profile } from '@vk/core';
import { CitizenStore } from '@vk/state';
import { VkIcon, VkPageHeader } from '@vk/ui';

interface Question {
  fact: Fact;
  text: string;
  kind: 'number' | 'choice' | 'yesno';
  options?: { value: string; label: string }[];
  show?: (p: Profile) => boolean;
}

const QUESTIONS: Question[] = [
  { fact: 'age', text: 'How old are you?', kind: 'number' },
  { fact: 'gender', text: 'You are', kind: 'choice', options: [{ value: 'female', label: 'Woman' }, { value: 'male', label: 'Man' }, { value: 'other', label: 'Other' }] },
  {
    fact: 'occupation', text: 'What do you mostly do?', kind: 'choice',
    options: [
      { value: 'farmer', label: 'Farming' }, { value: 'worker', label: 'Daily / unorganised work' }, { value: 'business', label: 'Own business' },
      { value: 'student', label: 'Studying' }, { value: 'homemaker', label: 'Home' }, { value: 'salaried', label: 'Salaried job' }, { value: 'retired', label: 'Retired / not working' },
    ],
  },
  { fact: 'bpl', text: 'Does your family have a BPL / priority ration card?', kind: 'yesno' },
  { fact: 'category', text: 'Community', kind: 'choice', options: [{ value: 'sc', label: 'SC' }, { value: 'st', label: 'ST' }, { value: 'obc', label: 'OBC' }, { value: 'minority', label: 'Minority' }, { value: 'general', label: 'General' }] },
  { fact: 'studying', text: 'Are you (or your child) studying now?', kind: 'yesno' },
  { fact: 'landOwner', text: 'Is there farm land in your family’s name?', kind: 'yesno', show: (p) => p.occupation === 'farmer' },
  { fact: 'pregnant', text: 'Are you pregnant?', kind: 'yesno', show: (p) => p.gender === 'female' },
  { fact: 'widow', text: 'Are you a widow?', kind: 'yesno', show: (p) => p.gender === 'female' },
  { fact: 'disability', text: 'Do you have a disability certificate?', kind: 'yesno' },
  { fact: 'incomeTaxPayer', text: 'Does anyone in the family pay income tax?', kind: 'yesno' },
  { fact: 'orgSector', text: 'Do you have PF / ESI at work?', kind: 'yesno' },
];

/**
 * Scheme Discovery microfrontend: an explainable eligibility engine. Rules live in data
 * (domains.json), evaluation is three-valued (eligible / need more answers / not eligible),
 * and every match says why. Answers stay on this device.
 */
@Component({
  selector: 'vk-schemes',
  imports: [RouterLink, VkIcon, VkPageHeader],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="sparkle" />
      <section class="card" aria-labelledby="about-you">
        <h2 id="about-you">About you</h2>
        <p class="muted">Answer what you can. Results update as you go. Answers stay on this phone.</p>
        @for (q of visible(); track q.fact) {
          <div class="block">
            <p class="field-label" [id]="'q-' + q.fact">{{ q.text }}</p>
            @switch (q.kind) {
              @case ('number') {
                <input class="input age" type="number" inputmode="numeric" min="0" max="120" [attr.aria-labelledby]="'q-' + q.fact" [value]="profile()[q.fact] ?? ''" (input)="setNumber(q.fact, $any($event.target).value)" />
              }
              @case ('yesno') {
                <div class="choice-row" role="radiogroup" [attr.aria-labelledby]="'q-' + q.fact">
                  <button type="button" role="radio" class="choice" [attr.aria-checked]="profile()[q.fact] === true" (click)="set(q.fact, true)">Yes</button>
                  <button type="button" role="radio" class="choice" [attr.aria-checked]="profile()[q.fact] === false" (click)="set(q.fact, false)">No</button>
                </div>
              }
              @default {
                <div class="choice-row" role="radiogroup" [attr.aria-labelledby]="'q-' + q.fact">
                  @for (o of q.options; track o.value) {
                    <button type="button" role="radio" class="choice" [attr.aria-checked]="profile()[q.fact] === o.value" (click)="set(q.fact, o.value)">{{ o.label }}</button>
                  }
                </div>
              }
            }
          </div>
        }
        <div class="actions"><button type="button" class="btn btn-secondary" (click)="reset()"><vk-icon name="restart" /><span>Start again</span></button></div>
      </section>

      <section aria-labelledby="results" aria-live="polite">
        <h2 class="section-label" id="results">{{ eligible().length }} likely · {{ maybe().length }} need more answers</h2>
        <div class="stack">
          @for (m of eligible(); track m.scheme.id) {
            <article class="card match">
              <header class="card-head">
                <span class="svc-icon"><vk-icon [name]="m.scheme.domain" /></span>
                <div><span class="badge ok"><vk-icon name="circleCheck" />Likely eligible</span><h3>{{ m.scheme.name }}</h3></div>
              </header>
              <p><strong>{{ m.scheme.benefit }}</strong></p>
              <p class="muted">Why: {{ m.scheme.why }}</p>
              <div class="actions">
                <a class="btn btn-primary" [routerLink]="['/voice']" [queryParams]="{ ask: m.scheme.name }"><vk-icon name="mic" /><span>{{ lang.ui('askByVoice') }}</span></a>
              </div>
              <p class="source"><vk-icon name="shield" /><span>{{ lang.ui('officialSource') }}: <a [href]="m.scheme.link" target="_blank" rel="noopener noreferrer">{{ host(m.scheme.link) }}</a></span></p>
            </article>
          }
          @for (m of maybe(); track m.scheme.id) {
            <div class="list-row card">
              <span class="svc-icon amber"><vk-icon name="circleHelp" /></span>
              <span class="grow"><strong>{{ m.scheme.name }}</strong><span class="muted">{{ m.scheme.benefit }} · answer: {{ missingText(m.missing) }}</span></span>
            </div>
          }
        </div>
      </section>
      <p class="muted">Eligibility here is a quick guide from sample rules. The office decides; carry the documents listed in each guide.</p>
    </div>
  `,
  styles: ['.age{max-width:140px} .match h3{font-size:var(--fs-l)} .list-row.card{padding:12px} .list-row .muted{display:block}'],
})
export class SchemesPage {
  protected readonly lang = inject(LanguageService);
  private readonly catalog = inject(CatalogService);
  private readonly citizen = inject(CitizenStore);
  protected readonly entry = DOMAINS.find((d) => d.id === 'schemes')!;
  protected readonly profile = signal<Profile>({ ...this.citizen.profile() });

  protected readonly visible = computed(() => QUESTIONS.filter((q) => !q.show || q.show(this.profile())));
  private readonly matches = computed(() => evaluateSchemes(this.catalog.domains()?.schemes ?? [], this.profile()));
  protected readonly eligible = computed(() => this.matches().filter((m) => m.status === 'eligible'));
  protected readonly maybe = computed(() => this.matches().filter((m) => m.status === 'maybe').slice(0, 8));

  constructor() {
    this.catalog.load();
    // Save answers (with consent). untracked: setProfile reads the store it writes, which must not re-trigger.
    effect(() => {
      const p = this.profile();
      untracked(() => this.citizen.setProfile(p));
    });
  }

  protected set(fact: Fact, value: string | boolean) {
    this.profile.update((p) => ({ ...p, [fact]: value }));
    this.citizen.track('schemes:answer');
  }
  protected setNumber(fact: Fact, raw: string) {
    const n = Number(raw);
    this.profile.update((p) => {
      const next = { ...p };
      if (raw === '' || Number.isNaN(n)) delete next[fact];
      else next[fact] = n;
      return next;
    });
  }
  protected reset() {
    this.profile.set({});
  }
  protected missingText(missing: Fact[]) {
    return missing.map((f) => QUESTIONS.find((q) => q.fact === f)?.text.replace(/\?$/, '') ?? f).join(', ');
  }
  protected host(link: string) {
    return link.replace(/^https?:\/\//, '').replace(/\/$/, '');
  }
}
