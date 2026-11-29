import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore } from '@vk/state';
import { VkEmpty, VkIcon, VkPageHeader } from '@vk/ui';

const KIND_ICON: Record<string, string> = { reminder: 'bell', fraud: 'shieldAlert', info: 'info', task: 'files' };

/** Notifications microfrontend: reminders for deadlines and next steps, plus alerts. */
@Component({
  selector: 'vk-notifications',
  imports: [RouterLink, VkPageHeader, VkIcon, VkEmpty],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="lang.pick(entry.name)" [subtitle]="lang.pick(entry.blurb)" icon="bell">
        @if (citizen.unread()) { <button type="button" class="text-btn" (click)="citizen.markRead()"><vk-icon name="check" />Mark all read</button> }
      </vk-page-header>

      <section aria-labelledby="rem">
        <h2 class="section-label" id="rem">Reminders</h2>
        @if (citizen.reminders().length) {
          <div class="list">
            @for (r of citizen.reminders(); track r.id) {
              <div class="list-row">
                <span class="svc-icon" [class.amber]="!r.done"><vk-icon [name]="r.done ? 'circleCheck' : 'bell'" /></span>
                <span class="grow"><strong>{{ r.title }}</strong><span class="muted">{{ r.text }} · {{ r.due.slice(0, 10) }}</span></span>
                @if (!r.done) { <button type="button" class="text-btn" (click)="citizen.completeReminder(r.id)">Done</button> }
              </div>
            }
          </div>
        } @else {
          <vk-empty icon="bell" text="No reminders. When you finish a service by voice, we remind you of the next step." />
        }
      </section>

      <section aria-labelledby="alerts">
        <h2 class="section-label" id="alerts">Alerts</h2>
        @if (citizen.notices().length) {
          <div class="list">
            @for (n of citizen.notices(); track n.id) {
              <div class="list-row" [class.unread]="!n.read">
                <span class="svc-icon" [class.danger]="n.kind === 'fraud'"><vk-icon [name]="icon[n.kind]" /></span>
                <span class="grow"><strong>{{ n.title }}</strong><span class="muted">{{ n.body }} · {{ n.at.slice(0, 10) }}</span></span>
                @if (n.link) { <a class="text-btn" [routerLink]="n.link" (click)="citizen.markRead(n.id)">Open</a> }
                @else if (!n.read) { <button type="button" class="text-btn" (click)="citizen.markRead(n.id)">Read</button> }
              </div>
            }
          </div>
        } @else {
          <vk-empty icon="info" text="No alerts yet." />
        }
      </section>
    </div>
  `,
  styles: ['.list-row .muted{display:block} .unread strong::after{content:" •";color:var(--amber-text)}'],
})
export class NotificationsPage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  protected readonly entry = DOMAINS.find((d) => d.id === 'notifications')!;
  protected readonly icon = KIND_ICON;
}
