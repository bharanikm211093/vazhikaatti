import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { VkCallout, VkDomainPage, VkIcon } from '@vk/ui';

const CHECKS = [
  { id: 'ec', text: 'Encumbrance certificate (EC) for 30 years shows no loans or other sales' },
  { id: 'title', text: 'Seller has the original title deeds (the full chain, not only the last deed)' },
  { id: 'patta', text: 'Patta / revenue record is in the seller’s name and matches the survey number' },
  { id: 'survey', text: 'Boundaries and area match the survey / FMB sketch on the ground' },
  { id: 'tax', text: 'Property tax and electricity bills are paid and in the seller’s name' },
  { id: 'approval', text: 'Layout / building approval exists (for plots and flats)' },
  { id: 'heirs', text: 'All legal heirs / co-owners sign the sale' },
  { id: 'court', text: 'No court case: checked the district court case status and asked neighbours' },
];

/** Land & Property microfrontend with a "before you pay any advance" verification checklist. */
@Component({
  selector: 'vk-land',
  imports: [VkDomainPage, VkCallout, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <vk-domain-page domain="land">
      <section class="card" aria-labelledby="buy-check">
        <h2 id="buy-check">Before you pay any advance</h2>
        <p class="muted">Tick each check you have done. {{ done() }} of {{ checks.length }} done.</p>
        <div class="bar block" role="progressbar" [attr.aria-valuenow]="done()" aria-valuemin="0" [attr.aria-valuemax]="checks.length"><span [style.width.%]="(done() / checks.length) * 100"></span></div>
        <ul class="checklist block">
          @for (c of checks; track c.id) {
            <li><button type="button" class="check" [attr.aria-pressed]="ticked().has(c.id)" (click)="toggle(c.id)"><span class="box"><vk-icon name="check" /></span><span class="doc">{{ c.text }}</span></button></li>
          }
        </ul>
        <div class="block">
          @if (done() === checks.length) {
            <vk-callout tone="ok" heading="All checks done"><p>Still get the sale deed reviewed by a lawyer before registration.</p></vk-callout>
          } @else {
            <vk-callout tone="danger" heading="Don't pay yet"><p>{{ checks.length - done() }} check(s) left. Most land frauds happen when buyers pay an advance before checking the EC and title.</p></vk-callout>
          }
        </div>
      </section>
    </vk-domain-page>
  `,
})
export class LandPage {
  protected readonly checks = CHECKS;
  protected readonly ticked = signal(new Set<string>());
  protected readonly done = computed(() => this.ticked().size);
  protected toggle(id: string) {
    const next = new Set(this.ticked());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.ticked.set(next);
  }
}
