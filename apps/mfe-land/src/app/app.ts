import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Root used only when this microfrontend runs on its own (development, isolated testing). */
@Component({
  selector: 'vk-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<main id="main"><router-outlet /></main>',
})
export class App {}
