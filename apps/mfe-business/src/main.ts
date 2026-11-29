import { initFederation } from '@angular-architects/native-federation';

// Standalone mode (nx serve mfe-business): the remote runs on its own on port 4211.
initFederation({}, { hostRemoteEntry: { url: './remoteEntry.json' } })
  .catch((err) => console.error(err))
  .then(() => import('./bootstrap'))
  .catch((err) => console.error(err));
