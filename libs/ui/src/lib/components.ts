
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { VkIcon } from './icon.component';

let uid = 0;

/** Page title block used at the top of every microfrontend. */
@Component({
  selector: 'vk-page-header',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      @if (icon()) {
        <span class="svc-icon" [class.danger]="tone() === 'danger'"><vk-icon [name]="icon()" /></span>
      }
      <div class="grow">
        @if (eyebrow()) { <p class="eyebrow">{{ eyebrow() }}</p> }
        <h1>{{ heading() }}</h1>
        @if (subtitle()) { <p>{{ subtitle() }}</p> }
      </div>
      <ng-content />
    </header>
  `,
  styles: [':host{display:block} .grow{flex:1;min-width:0}'],
})
export class VkPageHeader {
  readonly heading = input.required<string>();
  readonly subtitle = input<string>('');
  readonly eyebrow = input<string>('');
  readonly icon = input<string>('');
  readonly tone = input<'brand' | 'danger'>('brand');
}

/** Navigation tile (router link or external link). */
@Component({
  selector: 'vk-tile',
  imports: [RouterLink, VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (href()) {
      <a class="svc" [href]="href()" target="_blank" rel="noopener noreferrer">
        <span class="svc-icon" [class.danger]="tone() === 'danger'" [class.amber]="tone() === 'amber'"><vk-icon [name]="icon()" /></span>
        <span>{{ label() }} @if (sub()) { <span class="sub">{{ sub() }}</span> }</span>
      </a>
    } @else {
      <a class="svc" [routerLink]="link()" [queryParams]="query()">
        <span class="svc-icon" [class.danger]="tone() === 'danger'" [class.amber]="tone() === 'amber'"><vk-icon [name]="icon()" /></span>
        <span>{{ label() }} @if (sub()) { <span class="sub">{{ sub() }}</span> }</span>
      </a>
    }
  `,
  styles: [':host{display:block}'],
})
export class VkTile {
  readonly label = input.required<string>();
  readonly icon = input<string>('info');
  readonly sub = input<string>('');
  readonly link = input<string | unknown[]>('/');
  readonly query = input<Record<string, string> | null>(null);
  readonly href = input<string>('');
  readonly tone = input<'brand' | 'danger' | 'amber'>('brand');
}

/** Tip / warning / danger / info message box. Never colour-only: always an icon and a title. */
@Component({
  selector: 'vk-callout',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="callout" [class.danger]="tone() === 'danger'" [class.info]="tone() === 'info'" [class.ok]="tone() === 'ok'" [attr.role]="tone() === 'danger' ? 'alert' : null">
      <vk-icon [name]="icon() || defaultIcon()" />
      <div>
        @if (heading()) { <strong>{{ heading() }}</strong> }
        <ng-content />
      </div>
    </div>
  `,
  styles: [':host{display:block}'],
})
export class VkCallout {
  readonly tone = input<'warn' | 'danger' | 'info' | 'ok'>('warn');
  readonly heading = input<string>('');
  readonly icon = input<string>('');
  protected readonly defaultIcon = computed(() => ({ warn: 'alert', danger: 'shieldAlert', info: 'info', ok: 'circleCheck' })[this.tone()]);
}

export interface Fact {
  icon: string;
  label: string;
  value: string;
}

/** Where / fee / time style fact list. */
@Component({
  selector: 'vk-facts',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="facts">
      @for (f of facts(); track f.label) {
        <div class="fact">
          <vk-icon [name]="f.icon" />
          <div><span class="fact-label">{{ f.label }}</span><p>{{ f.value }}</p></div>
        </div>
      }
    </div>
  `,
})
export class VkFacts {
  readonly facts = input.required<Fact[]>();
}

/** Tickable document checklist (government workflow component). */
@Component({
  selector: 'vk-checklist',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="checklist">
      @for (item of items(); track item) {
        <li>
          @if (interactive()) {
            <button type="button" class="check" [attr.aria-pressed]="checked().has(item)" (click)="toggle(item)">
              <span class="box"><vk-icon name="check" /></span><span class="doc">{{ item }}</span>
            </button>
          } @else {
            <div class="check" [class.on]="checked().has(item)">
              <span class="box"><vk-icon name="check" /></span><span class="doc">{{ item }}</span>
            </div>
          }
        </li>
      }
    </ul>
  `,
})
export class VkChecklist {
  readonly items = input.required<string[]>();
  readonly interactive = input(true);
  readonly checked = model<Set<string>>(new Set());
  toggle(item: string) {
    const next = new Set(this.checked());
    if (next.has(item)) next.delete(item);
    else next.add(item);
    this.checked.set(next);
  }
}

/** Numbered step timeline (government workflow component). */
@Component({
  selector: 'vk-steps',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="timeline">
      @for (s of steps(); track $index) {
        <li><span class="dot">{{ $index + 1 }}</span><p>{{ s }}</p></li>
      }
    </ol>
  `,
})
export class VkSteps {
  readonly steps = input.required<string[]>();
}

/** "Official source" line shown under every piece of guidance. */
@Component({
  selector: 'vk-source',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p class="source">
      <vk-icon name="shield" />
      <span>
        {{ label() }}:
        <a [href]="link()" target="_blank" rel="noopener noreferrer">{{ pretty() }}</a>
        @if (verified()) { · {{ verifiedLabel() }} {{ verified() }} }
        @if (sampleLabel()) { · {{ sampleLabel() }} }
      </span>
    </p>
  `,
})
export class VkSource {
  readonly link = input.required<string>();
  readonly label = input('Official source');
  readonly verified = input<string>('');
  readonly verifiedLabel = input('checked');
  readonly sampleLabel = input('');
  protected readonly pretty = computed(() => this.link().replace(/^https?:\/\//, '').replace(/\/$/, ''));
}

/** Labelled form field wrapper: label, help text and error are tied to the control by id. */
@Component({
  selector: 'vk-field',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field-group">
      <label class="field-label" [attr.for]="controlId()">{{ label() }}</label>
      @if (help()) { <span class="field-help" [id]="controlId() + '-help'">{{ help() }}</span> }
      <ng-content />
      @if (error()) {
        <span class="field-error" [id]="controlId() + '-error'" role="alert"><vk-icon name="alert" />{{ error() }}</span>
      }
    </div>
  `,
})
export class VkField {
  readonly label = input.required<string>();
  readonly controlId = input.required<string>();
  readonly help = input<string>('');
  readonly error = input<string>('');
}

/** Bottom sheet on phones, centred dialog on larger screens (native <dialog>, focus-trapped by the browser). */
@Component({
  selector: 'vk-sheet',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg class="sheet" [attr.aria-labelledby]="titleId" (close)="closed.emit()" (click)="backdrop($event)">
      <div class="sheet-grip" aria-hidden="true"></div>
      <div class="sheet-head">
        <h2 [id]="titleId">{{ heading() }}</h2>
        <button type="button" class="icon-btn" [attr.aria-label]="closeLabel()" (click)="close()"><vk-icon name="close" /></button>
      </div>
      <ng-content />
    </dialog>
  `,
  styles: [`
    .sheet { border: 0; padding: 0 20px calc(20px + env(safe-area-inset-bottom)); background: var(--surface); color: var(--text);
      width: min(520px, 100vw); max-width: 100vw; max-height: 88dvh; border-radius: var(--r-l); box-shadow: var(--shadow-m); }
    .sheet::backdrop { background: rgba(10, 12, 11, 0.45); backdrop-filter: blur(2px); }
    .sheet[open] { animation: sheet-in 260ms var(--ease) both; }
    @keyframes sheet-in { from { opacity: 0; transform: translateY(20px); } }
    .sheet-grip { width: 36px; height: 4px; border-radius: var(--r-pill); background: var(--border-strong); margin: 10px auto 0; }
    .sheet-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; position: sticky; top: 0; background: var(--surface); padding: 12px 0; z-index: 1; }
    .sheet-head h2 { font-size: var(--fs-l); font-weight: 750; }
    @media (max-width: 640px) { .sheet { margin: auto 0 0; width: 100vw; border-radius: var(--r-l) var(--r-l) 0 0; } }
  `],
})
export class VkSheet {
  readonly heading = input.required<string>();
  readonly closeLabel = input('Close');
  readonly closed = output<void>();
  protected readonly titleId = `vk-sheet-${++uid}`;
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');
  open() {
    const d = this.dlg().nativeElement;
    if (!d.open) d.showModal();
  }
  close() {
    this.dlg().nativeElement.close();
  }
  protected backdrop(e: MouseEvent) {
    if (e.target === this.dlg().nativeElement) this.close();
  }
}

/** Segmented control (radio group). */
@Component({
  selector: 'vk-segmented',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="segmented" role="radiogroup" [attr.aria-label]="ariaLabel()">
      @for (o of options(); track o.value) {
        <button type="button" role="radio" [attr.aria-checked]="value() === o.value" (click)="value.set(o.value)">{{ o.label }}</button>
      }
    </div>
  `,
})
export class VkSegmented {
  readonly options = input.required<{ value: string; label: string }[]>();
  readonly ariaLabel = input('');
  readonly value = model<string>('');
}

/** Accessible switch row. */
@Component({
  selector: 'vk-switch',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="switch-row">
      <div>
        <span class="switch-label" [id]="labelId">{{ label() }}</span>
        @if (hint()) { <p class="field-help">{{ hint() }}</p> }
      </div>
      <label class="switch">
        <input type="checkbox" role="switch" [attr.aria-labelledby]="labelId" [checked]="checked()" (change)="checked.set($any($event.target).checked)" />
        <span class="switch-track" aria-hidden="true"><span class="switch-thumb"></span></span>
      </label>
    </div>
  `,
  styles: ['.switch-row{display:flex;align-items:center;justify-content:space-between;gap:16px} .switch-label{font-size:var(--fs-s);font-weight:700}'],
})
export class VkSwitch {
  readonly label = input.required<string>();
  readonly hint = input('');
  readonly checked = model(false);
  protected readonly labelId = `vk-switch-${++uid}`;
}

/** Reusable empty state. */
@Component({
  selector: 'vk-empty',
  imports: [VkIcon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="empty"><vk-icon [name]="icon()" /><p>{{ text() }}</p><ng-content /></div>`,
})
export class VkEmpty {
  readonly icon = input('info');
  readonly text = input.required<string>();
}

/** Bar chart row for simple, accessible charts (value shown as text too). */
@Component({
  selector: 'vk-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="bar-row">
      <span>{{ label() }}</span>
      <span class="bar" role="img" [attr.aria-label]="label() + ': ' + value()"><span [style.width.%]="pct()"></span></span>
      <strong>{{ value() }}</strong>
    </div>
  `,
})
export class VkBar {
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly max = input(1);
  protected readonly pct = computed(() => Math.round((this.value() / Math.max(1, this.max())) * 100));
}

/** Small helper to copy text with feedback. */
export function useCopy() {
  const copied = signal(false);
  return {
    copied,
    async copy(text: string) {
      try {
        await navigator.clipboard.writeText(text);
        copied.set(true);
        setTimeout(() => copied.set(false), 2000);
      } catch {
        copied.set(false);
      }
    },
  };
}
