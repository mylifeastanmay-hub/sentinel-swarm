import React, { useMemo, useState } from 'react';
import {
  Database,
  Download,
  FileJson,
  Search,
  Trash2,
} from 'lucide-react';
import type { IncidentRecord, RiskVerdict } from '../types';
import { exportLedgerCSV, exportLedgerJSON } from '../engine/ledger';

interface IncidentLedgerProps {
  records: IncidentRecord[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

type TierFilter = 'ALL' | 'CRITICAL' | 'HIGH' | 'SUSPICIOUS' | 'BENIGN';

function matchesFilter(verdict: RiskVerdict, filter: TierFilter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'CRITICAL') return verdict === 'CRITICAL SCAM';
  if (filter === 'HIGH') return verdict === 'HIGH THREAT';
  if (filter === 'SUSPICIOUS') return verdict === 'SUSPICIOUS';
  return verdict === 'BENIGN';
}

function badgeClass(verdict: RiskVerdict): string {
  switch (verdict) {
    case 'CRITICAL SCAM':
    case 'HIGH THREAT':
      return 'border-[#FF4365]/50 bg-[#FF4365]/10 text-[#FF4365]';
    case 'SUSPICIOUS':
      return 'border-[#F59E0B]/50 bg-[#F59E0B]/10 text-[#F59E0B]';
    case 'BENIGN':
      return 'border-[#00FF87]/40 bg-[#00FF87]/10 text-[#00FF87]';
  }
}

export const IncidentLedger: React.FC<IncidentLedgerProps> = ({
  records,
  onDelete,
  onClearAll,
}) => {
  const [query, setQuery] = useState<string>('');
  const [filter, setFilter] = useState<TierFilter>('ALL');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (!matchesFilter(r.verdict, filter)) return false;
      if (!q) return true;
      return (
        r.id.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.channel.toLowerCase().includes(q) ||
        r.excerpt.toLowerCase().includes(q) ||
        r.flaggedSignals.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [records, query, filter]);

  const counts = useMemo(() => {
    return {
      total: records.length,
      critical: records.filter((r) => r.verdict === 'CRITICAL SCAM').length,
      high: records.filter((r) => r.verdict === 'HIGH THREAT').length,
      suspicious: records.filter((r) => r.verdict === 'SUSPICIOUS').length,
      benign: records.filter((r) => r.verdict === 'BENIGN').length,
    };
  }, [records]);

  const handleClear = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      setTimeout(() => setConfirmClear(false), 4000);
      return;
    }
    onClearAll();
    setConfirmClear(false);
  };

  return (
    <div className="space-y-5">
      {/* Header / Controls */}
      <div className="terminal-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#00FF87]" />
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
              LOCAL INCIDENT LEDGER (browser localStorage)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => exportLedgerJSON(filtered.length > 0 ? filtered : records)}
              className="inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1.5 rounded-[6px] border border-[#00FF87]/40 bg-[#00FF87]/10 text-[#00FF87] hover:bg-[#00FF87]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <FileJson className="w-3.5 h-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              disabled={records.length === 0}
              onClick={() => exportLedgerCSV(filtered.length > 0 ? filtered : records)}
              className="inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1.5 rounded-[6px] border border-[#262626] bg-[#101010] text-zinc-200 hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              disabled={records.length === 0}
              onClick={handleClear}
              className={`inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1.5 rounded-[6px] border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                confirmClear
                  ? 'border-[#FF4365] bg-[#FF4365]/20 text-[#FF4365]'
                  : 'border-[#262626] bg-[#101010] text-zinc-400 hover:text-[#FF4365] hover:border-[#FF4365]/50'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5" />
              {confirmClear ? 'Click to Confirm Clear' : 'Clear Ledger'}
            </button>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-4">
          {[
            { label: 'ALL', val: counts.total, key: 'ALL' as TierFilter, cls: 'text-zinc-100' },
            { label: 'CRITICAL', val: counts.critical, key: 'CRITICAL' as TierFilter, cls: 'text-[#FF4365]' },
            { label: 'HIGH', val: counts.high, key: 'HIGH' as TierFilter, cls: 'text-[#FF4365]' },
            { label: 'SUSPICIOUS', val: counts.suspicious, key: 'SUSPICIOUS' as TierFilter, cls: 'text-[#F59E0B]' },
            { label: 'BENIGN', val: counts.benign, key: 'BENIGN' as TierFilter, cls: 'text-[#00FF87]' },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`text-left px-3 py-2 rounded-[6px] border transition-colors ${
                filter === item.key
                  ? 'bg-[#1D1D1D] border-[#00FF87]'
                  : 'bg-[#101010] border-[#262626] hover:border-zinc-500'
              }`}
            >
              <div className="font-mono text-[10px] text-zinc-500">{item.label}</div>
              <div className={`font-mono-tabular text-lg font-bold ${item.cls}`}>{item.val}</div>
            </button>
          ))}
        </div>

        {/* Search input */}
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search incident ID, channel, phrase, or excerpt..."
            className="w-full bg-[#0D0D0D] border border-[#262626] focus:border-[#00FF87] focus:outline-none rounded-[6px] pl-9 pr-3 py-2 text-xs text-zinc-100 placeholder:text-zinc-600 font-mono"
          />
        </div>
      </div>

      {/* Ledger list */}
      {filtered.length === 0 ? (
        <div className="terminal-panel p-8 text-center">
          <div className="font-mono text-xs text-zinc-400">
            {records.length === 0
              ? '// Ledger empty. Run a scan in Threat Analyzer or Audio Inspector and click Save to build an evidence report.'
              : '// No incidents match your current search or risk-tier filter.'}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <div key={item.id} className="terminal-panel p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="font-mono text-[11px] text-[#00FF87]">{item.id}</code>
                    <span className={`font-mono text-[10px] px-2 py-0.5 rounded-[4px] border ${badgeClass(item.verdict)}`}>
                      {item.verdict} · {item.score}/100
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500 px-1.5 py-0.5 rounded-[4px] border border-[#262626] bg-[#101010]">
                      {item.source === 'AUDIO_INSPECTOR' ? 'AUDIO FFT' : 'TEXT NLP'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-zinc-100 mt-1.5">{item.title}</div>
                  <div className="font-mono text-[11px] text-zinc-500 mt-0.5">
                    {new Date(item.createdAt).toLocaleString()} · {item.channel} · 0 KB uploaded
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  title="Delete incident"
                  className="p-1.5 rounded-[4px] border border-[#262626] text-zinc-500 hover:text-[#FF4365] hover:border-[#FF4365]/50 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-xs text-zinc-300 leading-relaxed bg-[#0D0D0D] border border-[#222222] rounded-[4px] p-2.5 break-words">
                {item.excerpt}
              </p>

              {item.flaggedSignals.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {item.flaggedSignals.map((sig, idx) => (
                    <span
                      key={`${sig}-${idx}`}
                      className="font-mono text-[10px] text-zinc-400 bg-[#101010] border border-[#262626] px-2 py-0.5 rounded-[3px]"
                    >
                      {sig}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
