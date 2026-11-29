import { Routes } from '@angular/router';
import { WalletPage } from './wallet.page';

// Exposed to the shell as 'mfe-wallet/./routes' and mounted at /wallet.
export const routes: Routes = [{ path: '', component: WalletPage, title: 'Wallet · Vazhikaatti' }];
