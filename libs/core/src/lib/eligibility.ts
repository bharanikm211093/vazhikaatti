import type { Fact, Profile, Rule, Scheme } from './models';

export type MatchStatus = 'eligible' | 'maybe' | 'no';

export interface Match {
  scheme: Scheme;
  status: MatchStatus;
  /** facts the rule needs that the citizen has not answered yet */
  missing: Fact[];
}

type Result = { ok: boolean | null; missing: Fact[] };

/** Three-valued rule evaluation: true, false, or unknown (null) when facts are missing. */
function evalRule(rule: Rule, p: Profile): Result {
  if ('all' in rule) {
    const parts = rule.all.map((r) => evalRule(r, p));
    if (parts.some((x) => x.ok === false)) return { ok: false, missing: [] };
    const missing = parts.flatMap((x) => x.missing);
    return { ok: parts.every((x) => x.ok === true) ? true : null, missing };
  }
  if ('any' in rule) {
    const parts = rule.any.map((r) => evalRule(r, p));
    if (parts.some((x) => x.ok === true)) return { ok: true, missing: [] };
    if (parts.every((x) => x.ok === false)) return { ok: false, missing: [] };
    return { ok: null, missing: parts.flatMap((x) => x.missing) };
  }
  if ('not' in rule) {
    const r = evalRule(rule.not, p);
    return { ok: r.ok === null ? null : !r.ok, missing: r.missing };
  }
  const value = p[rule.fact];
  if (value === undefined || value === '') return { ok: null, missing: [rule.fact] };
  if (rule.gte !== undefined && !(Number(value) >= rule.gte)) return { ok: false, missing: [] };
  if (rule.lte !== undefined && !(Number(value) <= rule.lte)) return { ok: false, missing: [] };
  if (rule.eq !== undefined && value !== rule.eq) return { ok: false, missing: [] };
  if (rule.in !== undefined && !rule.in.includes(value as string | boolean)) return { ok: false, missing: [] };
  return { ok: true, missing: [] };
}

/** Rank schemes for a profile: eligible first, then "maybe" (needs more answers). */
export function evaluateSchemes(schemes: Scheme[], profile: Profile): Match[] {
  return schemes
    .map((scheme) => {
      const r = evalRule(scheme.rule, profile);
      const status: MatchStatus = r.ok === true ? 'eligible' : r.ok === null ? 'maybe' : 'no';
      return { scheme, status, missing: [...new Set(r.missing)] };
    })
    .filter((m) => m.status !== 'no')
    .sort((a, b) => (a.status === b.status ? a.missing.length - b.missing.length : a.status === 'eligible' ? -1 : 1));
}
