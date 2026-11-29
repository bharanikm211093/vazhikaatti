// The 19 microfrontends (remotes) of the platform. Shared by workspace.mjs and collect-dist.mjs.
/** name, port, domain id (URL segment), human title */
export const REMOTES = [
  ['mfe-auth', 4201, 'auth', 'Authentication'],
  ['mfe-voice', 4202, 'voice', 'Voice Assistant'],
  ['mfe-schemes', 4203, 'schemes', 'Scheme Discovery'],
  ['mfe-services', 4204, 'services', 'Government Services'],
  ['mfe-land', 4205, 'land', 'Land & Property'],
  ['mfe-certificates', 4206, 'certificates', 'Certificates'],
  ['mfe-education', 4207, 'education', 'Education Services'],
  ['mfe-employment', 4208, 'employment', 'Employment Services'],
  ['mfe-agriculture', 4209, 'agriculture', 'Agriculture Services'],
  ['mfe-healthcare', 4210, 'healthcare', 'Healthcare Services'],
  ['mfe-business', 4211, 'business', 'Business Services'],
  ['mfe-legal', 4212, 'legal', 'Legal Assistance'],
  ['mfe-grievance', 4213, 'grievance', 'Grievance Portal'],
  ['mfe-fraud', 4214, 'fraud', 'Fraud Protection Center'],
  ['mfe-wallet', 4215, 'wallet', 'Document Wallet'],
  ['mfe-dashboard', 4216, 'dashboard', 'Citizen Dashboard'],
  ['mfe-notifications', 4217, 'notifications', 'Notifications'],
  ['mfe-analytics', 4218, 'analytics', 'Analytics'],
  ['mfe-admin', 4219, 'admin', 'Administration Portal'],
];
