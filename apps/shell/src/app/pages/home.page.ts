import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore } from '@vk/state';
import { ThemeService, VkIcon, VkTile } from '@vk/ui';

/** Topics shown first for each citizen mode. */
const MODE_FIRST: Record<string, string[]> = {
  senior: ['healthcare', 'certificates', 'schemes', 'fraud'],
  farmer: ['agriculture', 'land', 'schemes', 'certificates'],
  student: ['education', 'employment', 'certificates', 'schemes'],
  business: ['business', 'legal', 'schemes', 'fraud'],
};

/** Server-rendered home: one big "speak" action, then topics. Works on a 2G phone before JS loads. */
@Component({
  selector: 'vk-home',
  imports: [RouterLink, VkIcon, VkTile],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <section class="hero" aria-labelledby="hero-title">
        <a class="orb-link" routerLink="/voice" [attr.aria-label]="lang.ui('homeVoice')">
          <span class="orb"><vk-icon name="mic" /></span>
        </a>
        <div>
          <p class="greet">{{ lang.ui('helloGreeting') }}</p>
          <h1 id="hero-title">{{ lang.ui('homeTitle') }}</h1>
          <a class="btn btn-primary speak-cta" routerLink="/voice"><vk-icon name="mic" /><span>{{ lang.ui('homeVoice') }}</span></a>
          <p class="muted">{{ lang.ui('homeVoiceSub') }}</p>
          <p class="tagline">{{ lang.ui('tagline') }}</p>
        </div>
      </section>

      @if (citizen.activeTasks().length) {
        <section aria-labelledby="tasks-title">
          <h2 class="section-label" id="tasks-title">{{ lang.ui('tasks') }}</h2>
          <div class="list">
            @for (t of citizen.activeTasks().slice(0, 3); track t.id) {
              <a class="list-row" routerLink="/dashboard">
                <span class="svc-icon"><vk-icon [name]="t.serviceId" /></span>
                <span class="grow"><strong>{{ t.title }}</strong><span class="muted">{{ t.nextStep }}</span></span>
                <vk-icon name="chevron" />
              </a>
            }
          </div>
        </section>
      }

      <section aria-labelledby="topics-title">
        <h2 class="section-label" id="topics-title">{{ lang.ui('browseByTopic') }}</h2>
        <div class="grid-2 grid-3-wide">
          @for (d of topics(); track d.id) {
            <vk-tile [label]="lang.pick(d.name)" [sub]="lang.pick(d.blurb)" [icon]="d.icon" [link]="'/' + d.id" [tone]="d.id === 'fraud' ? 'danger' : 'brand'" />
          }
          <vk-tile [label]="lang.ui('allServices')" [icon]="'grid'" [link]="'/services'" />
        </div>
      </section>

      <a class="emergency" routerLink="/emergency">
        <span class="svc-icon danger"><vk-icon name="phone" /></span>
        <span class="grow"><strong>{{ lang.ui('emergency') }}</strong><span class="muted">112 · 1930 · 181 · 1098 · 14567 — {{ lang.ui('emergencySub') }}</span></span>
        <vk-icon name="chevron" />
      </a>

      <p class="muted note"><vk-icon name="info" /> {{ lang.ui('sample') }}</p>
    </div>
  `,
  styles: [`
    .hero { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 14px; padding: 18px 0 8px; }
    .orb-link { border-radius: 50%; }
    .orb { --size: 116px; width: var(--size); height: var(--size); border-radius: 50%; display: grid; place-items: center; color: #fff;
      background: radial-gradient(circle at 30% 24%, rgba(255,255,255,.7), rgba(255,255,255,0) 30%), radial-gradient(circle at 78% 82%, rgba(253,186,116,.42), rgba(253,186,116,0) 42%),
        radial-gradient(circle at 20% 80%, rgba(94,234,212,.55), rgba(94,234,212,0) 45%), linear-gradient(150deg, #2dd4bf 0%, #0d9488 45%, #115e59 100%);
      box-shadow: 0 18px 44px rgba(13,148,136,.32), 0 0 0 10px rgba(45,212,191,.08), inset 0 -10px 22px rgba(4,47,46,.25);
      animation: breathe 4.5s ease-in-out infinite; }
    .orb .icon { width: 36px; height: 36px; }
    @keyframes breathe { 0%,100% { transform: scale(1); } 50% { transform: scale(1.035); } }
    .greet { font-weight: 700; color: var(--brand-strong); font-size: var(--fs-m); }
    h1 { font-size: var(--fs-xl); font-weight: 750; letter-spacing: -0.025em; line-height: 1.2; margin: 2px 0 14px; }
    .speak-cta { margin: 0 auto 6px; }
    .tagline { margin-top: 8px; color: var(--brand-strong); font-size: var(--fs-xs); font-weight: 750; letter-spacing: .03em; text-transform: uppercase; }
    .emergency { display: flex; align-items: center; gap: 12px; padding: 12px; border-radius: var(--r-m); border: 1px solid var(--danger-line); background: var(--danger-bg); color: var(--text); text-decoration: none; }
    .emergency .grow { flex: 1; min-width: 0; } .emergency strong { display: block; color: var(--danger); }
    .note { display: flex; gap: 6px; align-items: flex-start; } .note .icon { width: 14px; height: 14px; margin-top: 3px; }
    .list-row .muted { display: block; }
    @media (min-width: 720px) { .hero { flex-direction: row; text-align: left; justify-content: center; gap: 28px; padding: 32px 0 16px; } .speak-cta { margin: 0 0 6px; } .orb { --size: 136px; } }
  `],
})
export class HomePage {
  protected readonly lang = inject(LanguageService);
  protected readonly citizen = inject(CitizenStore);
  private readonly theme = inject(ThemeService);
  protected readonly topics = computed(() => {
    const first = MODE_FIRST[this.theme.state().mode] ?? [];
    const home = DOMAINS.filter((d) => d.home);
    return [...home].sort((a, b) => {
      const ia = first.indexOf(a.id);
      const ib = first.indexOf(b.id);
      return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    });
  });
}
