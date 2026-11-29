import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SwUpdate } from '@angular/service-worker';
import { BUILT_IN, DOMAINS, LanguageService } from '@vk/core';
import { CitizenStore, OutboxStore, SessionStore } from '@vk/state';
import { ThemeService, VkIcon, VkSegmented, VkSheet, VkSwitch, type CitizenMode, type TextSize, type ThemeChoice } from '@vk/ui';
import { SpeechService, type Rate } from '@vk/voice';
import { filter, fromEvent } from 'rxjs';

@Component({
  selector: 'vk-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatProgressBarModule, MatSnackBarModule, VkIcon, VkSheet, VkSegmented, VkSwitch],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly lang = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly session = inject(SessionStore);
  protected readonly citizen = inject(CitizenStore);
  protected readonly outbox = inject(OutboxStore);
  protected readonly speech = inject(SpeechService);
  private readonly router = inject(Router);
  private readonly snack = inject(MatSnackBar);
  private readonly sw = inject(SwUpdate);
  private readonly destroyRef = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly langSheet = viewChild.required<VkSheet>('langSheet');
  protected readonly settingsSheet = viewChild.required<VkSheet>('settingsSheet');

  protected readonly navigating = signal(false);
  protected readonly online = signal(true);
  protected readonly builtIn = BUILT_IN as string[];
  protected readonly rail = computed(() => {
    return (['core', 'service', 'citizen'] as const).map((group) => ({
      group,
      items: DOMAINS.filter((d) => d.group === group && d.id !== 'voice').map((d) => ({ ...d, label: this.lang.pick(d.name) })),
    }));
  });

  protected readonly themeOptions = computed(() => [
    { value: 'system', label: this.lang.ui('themeSystem') },
    { value: 'light', label: this.lang.ui('themeLight') },
    { value: 'dark', label: this.lang.ui('themeDark') },
  ]);
  protected readonly textOptions = computed(() => [
    { value: 'normal', label: this.lang.ui('textNormal') },
    { value: 'large', label: this.lang.ui('textLarge') },
    { value: 'xl', label: this.lang.ui('textXl') },
  ]);
  protected readonly modeOptions = computed(() => [
    { value: 'general', label: this.lang.ui('modeGeneral') },
    { value: 'senior', label: this.lang.ui('modeSenior') },
    { value: 'farmer', label: this.lang.ui('modeFarmer') },
    { value: 'student', label: this.lang.ui('modeStudent') },
    { value: 'business', label: this.lang.ui('modeBusiness') },
  ]);
  protected readonly rateOptions = computed(() => [
    { value: 'slow', label: this.lang.t('speedSlow') },
    { value: 'normal', label: this.lang.t('speedNormal') },
    { value: 'fast', label: this.lang.t('speedFast') },
  ]);

  constructor() {
    // Loading bar while a microfrontend is fetched over a slow network.
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) this.navigating.set(true);
      if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) {
        this.navigating.set(false);
        if (e instanceof NavigationEnd) this.citizen.track(`view:${e.urlAfterRedirects.split(/[/?#]/)[1] || 'home'}`);
      }
    });

    if (this.browser) {
      this.online.set(navigator.onLine);
      fromEvent(window, 'offline').pipe(takeUntilDestroyed()).subscribe(() => this.online.set(false));
      fromEvent(window, 'online')
        .pipe(takeUntilDestroyed())
        .subscribe(() => {
          this.online.set(true);
          this.snack.open(this.lang.ui('backOnline'), undefined, { duration: 2500 });
        });
      if (this.sw.isEnabled) {
        this.sw.versionUpdates
          .pipe(filter((e) => e.type === 'VERSION_READY'), takeUntilDestroyed())
          .subscribe(() => {
            // Apply a new version at once, except in the middle of a conversation or a form.
            if (['/voice', '/grievance', '/auth', '/fraud', '/schemes'].some((x) => this.router.url.startsWith(x))) {
              this.snack.open(this.lang.ui('update'), this.lang.ui('reload'), { duration: 60000 }).onAction().subscribe(() => document.location.reload());
            } else document.location.reload();
          });
      }
      // Reminders that fell due become notices.
      effect(() => {
        const due = this.citizen.dueReminders();
        untracked(() => due.forEach((r) => this.citizen.notify({ kind: 'reminder', title: r.title, body: r.text, link: '/notifications' })));
      });
    }

    // First visit: ask for the language before anything else.
    afterNextRender(() => {
      if (!this.lang.chosen()) this.langSheet().open();
    });
  }

  protected chooseLanguage(code: string) {
    this.lang.set(code);
    this.langSheet().close();
    this.citizen.track(`lang:${code}`);
  }
  protected setTheme(v: string) {
    this.theme.update({ theme: v as ThemeChoice });
  }
  protected setText(v: string) {
    this.theme.update({ text: v as TextSize });
  }
  protected setMode(v: string) {
    this.theme.setMode(v as CitizenMode);
    if (v === 'senior') this.speech.setRate('slow');
  }
  protected setRate(v: string) {
    this.speech.setRate(v as Rate);
  }
  protected openLanguageFromSettings() {
    this.settingsSheet().close();
    this.langSheet().open();
  }
}
