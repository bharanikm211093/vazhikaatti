import { Routes } from '@angular/router';
import { VoicePage } from './voice.page';

// Exposed to the shell as 'mfe-voice/./routes' and mounted at /voice.
export const routes: Routes = [{ path: '', component: VoicePage, title: 'Voice assistant · Vazhikaatti' }];
