// Scam reports from the Fraud Protection Center. Kept in memory (capped) for the prototype:
// no personal data is collected, only what kind of scam, the suspicious link/number, and a short note.
const MAX = 500;
const reports = [];
const KINDS = ["fake-website", "agent-overcharge", "fake-call", "job", "scholarship", "loan", "land", "other"];

export function validateReport(body) {
  if (!body || typeof body !== "object") return "report body required";
  if (!KINDS.includes(body.kind)) return `kind must be one of: ${KINDS.join(", ")}`;
  if (body.where !== undefined && (typeof body.where !== "string" || body.where.length > 300)) return "where must be text up to 300 characters";
  if (body.note !== undefined && (typeof body.note !== "string" || body.note.length > 600)) return "note must be text up to 600 characters";
  if (body.state !== undefined && (typeof body.state !== "string" || body.state.length > 60)) return "state must be text up to 60 characters";
  return null;
}

export function addReport(body) {
  const report = {
    id: reports.length + 1,
    kind: body.kind,
    where: (body.where || "").trim(),
    note: (body.note || "").trim(),
    state: (body.state || "").trim(),
    at: new Date().toISOString(),
  };
  reports.push(report);
  if (reports.length > MAX) reports.shift();
  return { id: report.id, received: true };
}

export function reportSummary() {
  const byKind = Object.fromEntries(KINDS.map((k) => [k, 0]));
  for (const r of reports) byKind[r.kind]++;
  return { total: reports.length, byKind, latest: reports.slice(-5).reverse().map(({ kind, state, at }) => ({ kind, state, at })) };
}
