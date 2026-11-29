// Data contracts for /data/domains.json (guides, schemes, helplines).
// services.json (the voice conversation knowledge base) keeps the shape engine.js reads.

export interface Guide {
  id: string;
  title: string;
  summary: string;
  icon?: string;
  where?: string;
  fee?: string;
  time?: string;
  documents?: string[];
  steps?: string[];
  warnings?: string[];
  link?: string;
  helpline?: string;
  voiceAsk?: string;
  /** id of a services.json entry the voice assistant can run end to end */
  serviceId?: string;
}

export interface DomainContent {
  id: string;
  intro: string;
  guides: Guide[];
  links?: { label: string; url: string }[];
}

export type Fact = 'age' | 'gender' | 'occupation' | 'bpl' | 'category' | 'disability' | 'landOwner' | 'pregnant' | 'widow' | 'studying' | 'incomeTaxPayer' | 'orgSector';

export type Rule =
  | { fact: Fact; gte?: number; lte?: number; eq?: string | boolean; in?: (string | boolean)[] }
  | { all: Rule[] }
  | { any: Rule[] }
  | { not: Rule };

export interface Scheme {
  id: string;
  name: string;
  level: 'central' | 'state';
  domain: string;
  benefit: string;
  rule: Rule;
  /** plain-language reasons shown when matched */
  why: string;
  documents?: string[];
  link: string;
  serviceId?: string;
}

export interface Helpline {
  number: string;
  name: string;
  name_hi?: string;
  name_ta?: string;
  icon: string;
}

export interface DomainsData {
  lastVerified: string;
  note: string;
  domains: Record<string, DomainContent>;
  schemes: Scheme[];
  officialDomains: string[];
  scams: { id: string; title: string; signs: string[]; doThis: string }[];
}

export type Profile = Partial<Record<Fact, string | number | boolean>>;
