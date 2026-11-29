import { initFederation } from '@angular-architects/native-federation';

// Standalone mode (nx serve mfe-certificates): the remote runs on its own on port 4206.
initFederation({}, { hostRemoteEntry: { url: './remoteEntry.json' } })
  .catch((err) => console.error(err))
  .then(() => import('./bootstrap'))
  .catch((err) => console.error(err));
