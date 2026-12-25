import type { IncidentRecord } from '../types';

const STORAGE_KEY = 'sentinel_swarm_incident_ledger_v1';

export function loadLedger(): IncidentRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as IncidentRecord[];
  } catch {
    return [];
  }
}

export function saveLedger(records: IncidentRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Gracefully ignore storage quota errors
  }
}

export function createIncidentId(): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `SS-${Date.now().toString(36).toUpperCase()}-${rand}`;
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  // Neutralize formula injection characters for spreadsheet safety
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportLedgerJSON(records: IncidentRecord[]): void {
  const payload = {
    schema: 'sentinel-swarm-evidence-v1',
    exportedAt: new Date().toISOString(),
    bytesUploadedToCloud: 0,
    reportingHelplineIndia: '1930',
    cybercrimePortal: 'https://cybercrime.gov.in',
    totalIncidents: records.length,
    incidents: records,
  };
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    `sentinel-swarm-evidence-${stamp}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export function exportLedgerCSV(records: IncidentRecord[]): void {
  const headers = [
    'Incident ID',
    'Timestamp (ISO)',
    'Source',
    'Title',
    'Channel',
    'Threat Score',
    'Verdict',
    'Flagged Signals',
    'Excerpt',
    'Cloud Egress (Bytes)',
  ];
  const rows = records.map((r) => [
    r.id,
    r.createdAt,
    r.source,
    r.title,
    r.channel,
    r.score,
    r.verdict,
    r.flaggedSignals.join('; '),
    r.excerpt,
    r.bytesUploaded,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const stamp = new Date().toISOString().slice(0, 10);
  triggerDownload(
    `sentinel-swarm-evidence-${stamp}.csv`,
    csv,
    'text/csv;charset=utf-8'
  );
}
