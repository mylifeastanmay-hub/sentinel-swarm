import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Database,
  Shield,
  Terminal,
  WifiOff,
  ExternalLink,
} from 'lucide-react';
import { ScamAnalyzer } from './components/ScamAnalyzer';
import { AudioInspector } from './components/AudioInspector';
import { EdgeBenchmarks } from './components/EdgeBenchmarks';
import { IncidentLedger } from './components/IncidentLedger';
import { loadLedger, saveLedger } from './engine/ledger';
import type { IncidentRecord } from './types';

type TabId = 'analyzer' | 'audio' | 'benchmarks' | 'ledger';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('analyzer');
  const [records, setRecords] = useState<IncidentRecord[]>(() => loadLedger());

  useEffect(() => {
    saveLedger(records);
  }, [records]);

  const handleSaveIncident = (record: IncidentRecord) => {
    setRecords((prev) => [record, ...prev]);
  };

  const handleDeleteIncident = (id: string) => {
    setRecords((prev) => prev.filter((r) => r.id !== id));
  };

  const handleClearLedger = () => {
    setRecords([]);
  };

  const tabs: Array<{ id: TabId; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'analyzer',
      label: 'Scam & Digital Arrest Analyzer',
      shortLabel: 'Scam NLP',
      icon: <Terminal className="w-3.5 h-3.5" />,
    },
    {
      id: 'audio',
      label: 'Audio Spectral Inspector',
      shortLabel: 'Voice FFT',
      icon: <Activity className="w-3.5 h-3.5" />,
    },
    {
      id: 'benchmarks',
      label: 'ExecuTorch Benchmarks',
      shortLabel: 'Benchmarks',
      icon: <Cpu className="w-3.5 h-3.5" />,
    },
    {
      id: 'ledger',
      label: 'Incident Ledger',
      shortLabel: 'Ledger',
      icon: <Database className="w-3.5 h-3.5" />,
      badge: records.length,
    },
  ];

  return (
    <div className="min-h-screen bg-[#0D0D0D] text-[#E5E5E5] grid-bg flex flex-col">
      {/* Top Telemetry Bar */}
      <header className="sticky top-0 z-30 bg-[#0D0D0D]/95 backdrop-blur border-b border-[#262626]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2">
          {/* Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[6px] bg-[#141414] border border-[#00FF87]/50 flex items-center justify-center shrink-0">
              <Shield className="w-4 h-4 text-[#00FF87]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-bold tracking-tight text-white truncate">
                  SENTINEL<span className="text-[#00FF87]">_SWARM</span>
                </span>
                <span className="hidden md:inline font-mono text-[10px] text-zinc-500 border border-[#262626] px-1.5 py-0.5 rounded-[3px]">
                  INT8 EDGE
                </span>
              </div>
              <div className="font-mono text-[10px] text-zinc-500 hidden sm:block truncate">
                ZERO-CLOUD BILINGUAL SCAM &amp; DEEPFAKE DEFENSE CONSOLE
              </div>
            </div>
          </div>

          {/* Right live telemetry pills */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold text-[#00FF87] bg-[#00FF87]/10 border border-[#00FF87]/35 px-2.5 py-1 rounded-[4px]">
              <WifiOff className="w-3 h-3" />
              <span>0 KB UPLOADED</span>
            </div>
            <a
              href="https://github.com/mylifeastanmay-hub/sentinel-swarm"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 hover:text-white border border-[#262626] hover:border-zinc-500 bg-[#141414] px-2.5 py-1 rounded-[4px] transition-colors"
            >
              GitHub
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>

        {/* Navigation tabs */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 border-t border-[#1D1D1D]">
          <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar py-2" aria-label="Primary modules">
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 font-mono text-xs px-3 py-1.5 rounded-[5px] border whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? 'bg-[#141414] border-[#00FF87] text-[#00FF87]'
                      : 'bg-transparent border-transparent text-zinc-400 hover:text-zinc-200 hover:bg-[#141414]/60'
                  }`}
                >
                  {t.icon}
                  <span className="hidden md:inline">{t.label}</span>
                  <span className="md:hidden">{t.shortLabel}</span>
                  {typeof t.badge === 'number' && t.badge > 0 && (
                    <span className="font-mono-tabular text-[10px] bg-[#00FF87]/15 text-[#00FF87] border border-[#00FF87]/35 px-1.5 py-0 rounded-[3px]">
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-5 sm:py-6">
        {/* Compact Status Strip */}
        <div className="mb-5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="terminal-panel px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] text-zinc-500 uppercase">Runtime Mode</div>
              <div className="font-mono text-xs font-semibold text-[#00FF87]">ON-DEVICE</div>
            </div>
            <span className="w-2 h-2 rounded-full bg-[#00FF87] shrink-0" />
          </div>
          <div className="terminal-panel px-3.5 py-2.5">
            <div className="font-mono text-[10px] text-zinc-500 uppercase">Network Egress</div>
            <div className="font-mono-tabular text-xs font-semibold text-zinc-100">0 B / Local RAM</div>
          </div>
          <div className="terminal-panel px-3.5 py-2.5">
            <div className="font-mono text-[10px] text-zinc-500 uppercase">Edge Latency</div>
            <div className="font-mono-tabular text-xs font-semibold text-zinc-100">2.84 ms (INT8)</div>
          </div>
          <div className="terminal-panel px-3.5 py-2.5">
            <div className="font-mono text-[10px] text-zinc-500 uppercase">India Helpline</div>
            <div className="font-mono-tabular text-xs font-semibold text-[#FF4365]">1930 · cybercrime.gov.in</div>
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'analyzer' && <ScamAnalyzer onSaveIncident={handleSaveIncident} />}
        {activeTab === 'audio' && <AudioInspector onSaveIncident={handleSaveIncident} />}
        {activeTab === 'benchmarks' && <EdgeBenchmarks />}
        {activeTab === 'ledger' && (
          <IncidentLedger
            records={records}
            onDelete={handleDeleteIncident}
            onClearAll={handleClearLedger}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#262626] bg-[#0D0D0D]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-zinc-500">
          <div>
            Sentinel Swarm · Built by Tanmay Atul Dhoot · Zero-Cloud AI Security Guardian
          </div>
          <div className="flex items-center gap-3">
            <span>DPDP Act 2023 Aligned</span>
            <span>·</span>
            <span className="text-[#00FF87]">Saved Incidents: {records.length}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
