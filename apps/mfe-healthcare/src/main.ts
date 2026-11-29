import { initFederation } from '@angular-architects/native-federation';

// Standalone mode (nx serve mfe-healthcare): the remote runs on its own on port 4210.
initFederation({}, { hostRemoteEntry: { url: './remoteEntry.json' } })
  .catch((err) => console.error(err))
  .then(() => import('./bootstrap'))
  .catch((err) => console.error(err));
