import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { VkIcon } from './icon.component';
import { VkCallout, VkChecklist, VkFacts, VkSource, VkSteps } from './components';

/** One piece of process guidance: what it is, where, fee, time, documents, steps, warnings. */
export interface GuideView {
  id: string;
  title: string;
  summary: string;
  icon?: string;
  where?: string;
  fee?: string;
  time?: string;
  documents?: string[];
  steps?: string[];
  warnings?: string[];
  link?: string;
  helpline?: string;
  voiceAsk?: string;
}

export interface GuideLabels {
  where: string;
  fee: string;
  time: string;
  documents: string;
  docsHint: string;
  steps: string;
  warnings: string;
  askByVoice: string;
  officialSource: string;
  sample: string;
  more: string;
  less: string;
  helpline: string;
}

export const GUIDE_LABELS_EN: GuideLabels = {
  where: 'Where to apply',
  fee: 'Fee',
  time: 'Time',
  documents: 'Documents to carry',
  docsHint: 'Tap each document you already have.',
  steps: 'Steps',
  warnings: 'Watch out',
  askByVoice: 'Ask by voice',
  officialSource: 'Official source',
  sample: 'sample guidance, check before you go',
  more: 'Show steps',
  less: 'Hide steps',
  helpline: 'Helpline',
};

/**
 * Government workflow component: renders a guide as a card with facts, a document checklist,
 * a step timeline, fraud warnings, the official link and an "Ask by voice" hand-off.
 */
@Component({
  selector: 'vk-guide-card',
  imports: [RouterLink, VkIcon, VkFacts, VkChecklist, VkSteps, VkCallout, VkSource],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="card" [attr.aria-labelledby]="'g-' + guide().id">
      <header class="card-head">
        <span class="svc-icon"><vk-icon [name]="guide().icon || 'files'" /></span>
        <div>
          <h2 [id]="'g-' + guide().id">{{ guide().title }}</h2>
          <p class="muted">{{ guide().summary }}</p>
        </div>
      </header>

      @if (facts().length) { <vk-facts [facts]="facts()" /> }

      @if (open()) {
        @if (guide().documents?.length) {
          <section class="block">
            <h3 class="block-title"><vk-icon name="files" />{{ labels().documents }}</h3>
            <p class="hint">{{ labels().docsHint }}</p>
            <vk-checklist [items]="guide().documents!" />
          </section>
        }
        @if (guide().steps?.length) {
          <section class="block">
            <h3 class="block-title"><vk-icon name="steps" />{{ labels().steps }}</h3>
            <vk-steps [steps]="guide().steps!" />
          </section>
        }
        @if (guide().warnings?.length) {
          <div class="block">
            <vk-callout tone="danger" [heading]="labels().warnings">
              @for (w of guide().warnings; track w) { <p>{{ w }}</p> }
            </vk-callout>
          </div>
        }
      }

      <div class="actions">
        <a class="btn btn-secondary" [routerLink]="['/voice']" [queryParams]="{ ask: guide().voiceAsk || guide().title }">
          <vk-icon name="mic" /><span>{{ labels().askByVoice }}</span>
        </a>
        @if (hasDetails()) {
          <button type="button" class="btn btn-secondary" [attr.aria-expanded]="open()" (click)="open.set(!open())">
            <vk-icon [name]="open() ? 'close' : 'steps'" /><span>{{ open() ? labels().less : labels().more }}</span>
          </button>
        }
      </div>
      @if (guide().helpline) {
        <p class="source"><vk-icon name="phone" /><span>{{ labels().helpline }}: <a [href]="'tel:' + guide().helpline">{{ guide().helpline }}</a></span></p>
      }
      @if (guide().link) {
        <vk-source [link]="guide().link!" [label]="labels().officialSource" [sampleLabel]="labels().sample" />
      }
    </article>
  `,
})
export class VkGuideCard {
  readonly guide = input.required<GuideView>();
  readonly labels = input<GuideLabels>(GUIDE_LABELS_EN);
  readonly startOpen = input(false);
  protected readonly open = signal(false);
  protected readonly hasDetails = computed(() => !!(this.guide().documents?.length || this.guide().steps?.length || this.guide().warnings?.length));
  protected readonly facts = computed(() => {
    const g = this.guide();
    const l = this.labels();
    return [
      g.where ? { icon: 'pin', label: l.where, value: g.where } : null,
      g.fee ? { icon: 'rupee', label: l.fee, value: g.fee } : null,
      g.time ? { icon: 'clock', label: l.time, value: g.time } : null,
    ].filter((f): f is { icon: string; label: string; value: string } => !!f);
  });
  ngOnInit() {
    this.open.set(this.startOpen());
  }
}
