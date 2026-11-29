import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore, SessionStore, type TaskStatus } from '@vk/state';
import { VkEmpty, VkIcon, VkPageHeader } from '@vk/ui';

const STATUS: Record<TaskStatus, { label: string; cls: string; icon: string }> = {
  started: { label: 'In progress', cls: 'warn', icon: 'clock' },
  ready: { label: 'Ready to submit', cls: 'brand', icon: 'files' },
  done: { label: 'Done', cls: 'ok', icon: 'circleCheck' },
};

/** Citizen Dashboard microfrontend: every task with its next step, documents progress and reminders. */
@Component({
  selector: 'vk-dashboard',
  imports: [RouterLink, VkPageHeader, VkIcon, VkEmpty],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <vk-page-header [heading]="greeting()" [subtitle]="lang.pick(entry.blurb)" icon="layout" />
      <div class="grid-2">
        <div class="stat"><div class="value">{{ citizen.activeTasks().length }}</div><div class="label">Open tasks</div></div>
        <div class="stat"><div class="value">{{ citizen.dueReminders().length }}</div><div class="label">Reminders due</div></div>
      </div>

      @for (t of citizen.tasks(); track t.id) {
        <article class="card">
          <header class="card-head">
            <span class="svc-icon"><vk-icon [name]="t.serviceId" /></span>
            <div class="grow">
              <span class="badge" [class]="status[t.status].cls"><vk-icon [name]="status[t.status].icon" />{{ status[t.status].label }}</span>
              <h2>{{ t.title }}</h2>
            </div>
          </header>
          <div class="next"><vk-icon name="pin" /><span>{{ t.nextStep }}</span></div>
          <p class="muted block">Documents: {{ have(t.documents) }} of {{ t.documents.length }} ready · <a routerLink="/wallet">check list</a></p>
          <div class="actions">
            @if (t.status === 'started') { <button type="button" class="btn btn-secondary" (click)="citizen.setTaskStatus(t.id, 'ready')"><vk-icon name="files" /><span>Documents ready</span></button> }
            @if (t.status !== 'done') { <button type="button" class="btn btn-secondary" (click)="citizen.setTaskStatus(t.id, 'done')"><vk-icon name="circleCheck" /><span>Mark done</span></button> }
            @else { <button type="button" class="btn btn-secondary" (click)="citizen.removeTask(t.id)"><vk-icon name="trash" /><span>Remove</span></button> }
            <a class="btn btn-secondary" routerLink="/voice" [queryParams]="{ ask: t.title }"><vk-icon name="mic" /><span>Ask again</span></a>
          </div>
        </article>
      } @empty {
        <vk-empty icon="layout" text="No tasks yet. Ask for any service by voice and it will appear here with its checklist.">
          <a class="btn btn-primary" routerLink="/voice"><vk-icon name="mic" /><span>{{ lang.ui('speak') }}</span></a>
        </vk-empty>
      }
    </div>
  `,
  styles: ['.grow{flex:1;min-width:0} .badge{margin-bottom:4px}'],
})
export class DashboardPage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  private readonly session = inject(SessionStore);
  protected readonly entry = DOMAINS.find((d) => d.id === 'dashboard')!;
  protected readonly status = STATUS;
  protected readonly greeting = computed(() => (this.session.displayName() ? `${this.lang.pick(this.entry.name)} · ${this.session.displayName()}` : this.lang.pick(this.entry.name)));
  protected have(docs: string[]) {
    return docs.filter((d) => this.citizen.documents()[d]).length;
  }
}
