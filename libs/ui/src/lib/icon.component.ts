import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { iconPath } from './icons';

interface Shape {
  tag: 'path' | 'circle' | 'rect';
  a: Record<string, string>;
}

// Parse the constant icon markup once into plain data, so icons render as real SVG elements:
// no innerHTML (which the server-side DOM can't do) and no sanitizer bypass.
const cache = new Map<string, Shape[]>();
function shapes(name: string): Shape[] {
  const markup = iconPath(name);
  let parsed = cache.get(markup);
  if (!parsed) {
    parsed = [...markup.matchAll(/<(path|circle|rect)\s+([^>]*?)\/?>/g)].map(([, tag, attrs]) => ({
      tag: tag as Shape['tag'],
      a: Object.fromEntries([...attrs.matchAll(/([a-z-]+)="([^"]*)"/g)].map(([, k, v]) => [k, v])),
    }));
    cache.set(markup, parsed);
  }
  return parsed;
}

/** <vk-icon name="mic" /> : decorative SVG icon from the shared family. */
@Component({
  selector: 'vk-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'vk-icon', 'aria-hidden': 'true' },
  template: `<svg
    class="icon"
    [class]="extraClass()"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    focusable="false"
  >
    @for (s of shapes(); track $index) {
      @switch (s.tag) {
        @case ('path') { <svg:path [attr.d]="s.a['d']" /> }
        @case ('circle') { <svg:circle [attr.cx]="s.a['cx']" [attr.cy]="s.a['cy']" [attr.r]="s.a['r']" /> }
        @case ('rect') { <svg:rect [attr.x]="s.a['x'] ?? null" [attr.y]="s.a['y'] ?? null" [attr.width]="s.a['width']" [attr.height]="s.a['height']" [attr.rx]="s.a['rx'] ?? null" /> }
      }
    }
  </svg>`,
  styles: [':host { display: contents; }'],
})
export class VkIcon {
  readonly name = input.required<string>();
  readonly extraClass = input<string>('', { alias: 'class' });
  protected readonly shapes = computed(() => shapes(this.name()));
}
