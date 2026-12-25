import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  BookmarkPlus,
  PhoneOff,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  ExternalLink,
  Copy,
  Check,
} from 'lucide-react';
import { SCAM_PRESETS, VECTOR_META, analyzeThreatText } from '../engine/threatEngine';
import type { IncidentRecord, RiskVerdict, ThreatMatch, VectorKey } from '../types';
import { createIncidentId } from '../engine/ledger';

interface ScamAnalyzerProps {
  onSaveIncident: (record: IncidentRecord) => void;
}

function getVerdictStyles(verdict: RiskVerdict) {
  switch (verdict) {
    case 'CRITICAL SCAM':
      return {
        text: 'text-[#FF4365]',
        border: 'border-[#FF4365]/60',
        bg: 'bg-[#FF4365]/10',
        bar: 'bg-[#FF4365]',
        dot: 'bg-[#FF4365]',
      };
    case 'HIGH THREAT':
      return {
        text: 'text-[#FF4365]',
        border: 'border-[#FF4365]/40',
        bg: 'bg-[#FF4365]/10',
        bar: 'bg-[#FF4365]',
        dot: 'bg-[#FF4365]',
      };
    case 'SUSPICIOUS':
      return {
        text: 'text-[#F59E0B]',
        border: 'border-[#F59E0B]/50',
        bg: 'bg-[#F59E0B]/10',
        bar: 'bg-[#F59E0B]',
        dot: 'bg-[#F59E0B]',
      };
    case 'BENIGN':
      return {
        text: 'text-[#00FF87]',
        border: 'border-[#00FF87]/40',
        bg: 'bg-[#00FF87]/10',
        bar: 'bg-[#00FF87]',
        dot: 'bg-[#00FF87]',
      };
  }
}

function getMatchHighlightClass(vector: VectorKey): string {
  switch (vector) {
    case 'digital_arrest':
    case 'financial_otp':
    case 'phishing_apk':
      return 'bg-[#FF4365]/20 text-[#FFD0D8] border-b border-[#FF4365] px-1 rounded-[2px]';
    case 'hinglish_coercion':
      return 'bg-[#F59E0B]/20 text-[#FDE68A] border-b border-[#F59E0B] px-1 rounded-[2px]';
  }
}

function renderHighlightedText(text: string, matches: ThreatMatch[]): React.ReactNode {
  if (!text) {
    return (
      <span className="text-zinc-500 font-mono text-xs">
        // Awaiting transcript, SMS, or WhatsApp message input...
      </span>
    );
  }
  if (matches.length === 0) {
    return <span>{text}</span>;
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;

  matches.forEach((m, idx) => {
    if (m.start > cursor) {
      parts.push(<React.Fragment key={`t-${idx}`}>{text.slice(cursor, m.start)}</React.Fragment>);
    }
    parts.push(
      <mark
        key={`m-${idx}`}
        title={`[${VECTOR_META[m.vector].shortLabel} +${m.weight}] ${m.reason}`}
        className={`${getMatchHighlightClass(m.vector)} cursor-help transition-colors`}
      >
        {text.slice(m.start, m.end)}
      </mark>
    );
    cursor = m.end;
  });

  if (cursor < text.length) {
    parts.push(<React.Fragment key="tail">{text.slice(cursor)}</React.Fragment>);
  }

  return parts;
}

const DEFENSE_CHECKLIST = [
  {
    id: 'disconnect',
    title: 'Disconnect Immediately',
    detail: 'No Indian agency (CBI, ED, Police, NCB, TRAI, Supreme Court) conducts "Digital Arrest" or video-warrant interrogations.',
    critical: true,
  },
  {
    id: 'helpline',
    title: 'Dial 1930 (National Cybercrime Helpline)',
    detail: 'Report financial fraud within the golden hour to initiate rapid inter-bank fund freeze requests.',
    critical: true,
  },
  {
    id: 'portal',
    title: 'File Evidence on cybercrime.gov.in',
    detail: 'Attach screenshots, caller numbers, UPI IDs, and the JSON/CSV ledger exported from this console.',
    critical: false,
  },
  {
    id: 'zero-otp',
    title: 'Zero OTP / APK / Screen-Share Rule',
    detail: 'Never install sideloaded .apk files, AnyDesk/TeamViewer, or share 6-digit OTPs, UPI PINs, or CVV codes.',
    critical: false,
  },
];

export const ScamAnalyzer: React.FC<ScamAnalyzerProps> = ({ onSaveIncident }) => {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(SCAM_PRESETS[0].id);
  const [inputText, setInputText] = useState<string>(SCAM_PRESETS[0].sample);
  const [channel, setChannel] = useState<string>(SCAM_PRESETS[0].channel);
  const [displayScore, setDisplayScore] = useState<number>(0);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<boolean>(false);

  const result = useMemo(() => analyzeThreatText(inputText), [inputText]);
  const styles = getVerdictStyles(result.verdict);

  // Smooth score gauge animation
  useEffect(() => {
    const target = result.score;
    const start = displayScore;
    if (start === target) return;

    const duration = 380;
    const t0 = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayScore(Math.round(start + (target - start) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.score]);

  const handleSelectPreset = (presetId: string) => {
    const preset = SCAM_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedPresetId(preset.id);
    setInputText(preset.sample);
    setChannel(preset.channel);
    setSavedNotice(false);
  };

  const handleClear = () => {
    setSelectedPresetId('');
    setInputText('');
    setChannel('MANUAL INPUT');
    setSavedNotice(false);
  };

  const handleSave = () => {
    if (!result.text) return;
    const activePreset = SCAM_PRESETS.find((p) => p.id === selectedPresetId);
    const record: IncidentRecord = {
      id: createIncidentId(),
      createdAt: new Date().toISOString(),
      source: 'TEXT_ANALYZER',
      title: activePreset ? activePreset.label : `Manual Scan (${result.languageHint})`,
      channel,
      score: result.score,
      verdict: result.verdict,
      excerpt: result.text.length > 260 ? `${result.text.slice(0, 260)}...` : result.text,
      flaggedSignals: Array.from(new Set(result.matches.map((m) => m.phrase.toLowerCase()))).slice(0, 10),
      bytesUploaded: 0,
      metrics: {
        inferenceMs: result.inferenceMs,
      },
    };
    onSaveIncident(record);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2600);
  };

  const handleCopy1930 = () => {
    navigator.clipboard?.writeText('1930').catch(() => {});
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Preset selector bar */}
      <div className="terminal-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-[#00FF87]" />
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-300">
              REAL-WORLD SCAM PRESETS // BILINGUAL (EN + HI / HINGLISH)
            </span>
          </div>
          <span className="font-mono text-[11px] text-[#00FF87] bg-[#00FF87]/10 border border-[#00FF87]/30 px-2 py-0.5 rounded-[4px]">
            LOCAL ENGINE • 0 KB EGRESS
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {SCAM_PRESETS.map((preset) => {
            const active = selectedPresetId === preset.id;
            const isControl = preset.id === 'legit-bank-control';
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                className={`text-left px-3 py-2.5 rounded-[6px] border transition-all min-w-0 ${
                  active
                    ? isControl
                      ? 'bg-[#00FF87]/10 border-[#00FF87] text-white'
                      : 'bg-[#1D1D1D] border-[#00FF87] text-white'
                    : 'bg-[#101010] border-[#262626] text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500 truncate">
                    {preset.language}
                  </span>
                  {isControl ? (
                    <span className="font-mono text-[10px] text-[#00FF87]">CTRL</span>
                  ) : (
                    <span className="font-mono text-[10px] text-[#FF4365]">RISK</span>
                  )}
                </div>
                <div className="text-xs font-medium leading-snug truncate">{preset.label}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main workspace split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Input + Annotated Preview */}
        <div className="lg:col-span-7 space-y-4 min-w-0">
          <div className="terminal-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <label htmlFor="scam-input" className="font-mono text-xs text-zinc-300 uppercase tracking-wider">
                INPUT TRANSCRIPT / SMS / WHATSAPP TEXT
              </label>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-zinc-500">
                  {result.wordCount} words · {result.languageHint}
                </span>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400 hover:text-white border border-[#262626] hover:border-zinc-500 px-2 py-1 rounded-[4px] transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear
                </button>
              </div>
            </div>

            <textarea
              id="scam-input"
              value={inputText}
              onChange={(e) => {
                setInputText(e.target.value);
                if (selectedPresetId) setSelectedPresetId('');
              }}
              rows={5}
              placeholder="Paste suspicious call transcript, Hinglish KYC SMS, WhatsApp Digital Arrest threat, or URL/APK message..."
              className="w-full bg-[#0D0D0D] border border-[#262626] focus:border-[#00FF87] focus:outline-none rounded-[6px] p-3 text-sm text-zinc-100 placeholder:text-zinc-600 leading-relaxed resize-y"
            />
          </div>

          {/* Annotated trigger highlights */}
          <div className="terminal-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <span className="font-mono text-xs text-zinc-300 uppercase tracking-wider">
                INLINE TRIGGER ANNOTATION ({result.matches.length} MATCHES)
              </span>
              <div className="flex items-center gap-3 font-mono text-[10px]">
                <span className="inline-flex items-center gap-1.5 text-zinc-400">
                  <span className="w-2 h-2 rounded-sm bg-[#FF4365]" />
                  Impersonation / OTP / APK
                </span>
                <span className="inline-flex items-center gap-1.5 text-zinc-400">
                  <span className="w-2 h-2 rounded-sm bg-[#F59E0B]" />
                  HI-EN Coercion
                </span>
              </div>
            </div>
            <div className="bg-[#0D0D0D] border border-[#222222] rounded-[6px] p-3.5 text-sm leading-7 text-zinc-200 break-words">
              {renderHighlightedText(result.text, result.matches)}
            </div>
            {result.matches.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {result.matches.slice(0, 8).map((m, i) => (
                  <span
                    key={`${m.phrase}-${i}`}
                    className={`font-mono text-[11px] px-2 py-0.5 rounded-[4px] border ${
                      m.vector === 'hinglish_coercion'
                        ? 'border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#FCD34D]'
                        : 'border-[#FF4365]/40 bg-[#FF4365]/10 text-[#FDA4AF]'
                    }`}
                    title={m.reason}
                  >
                    {m.phrase} (+{m.weight})
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Threat Score, Vector Breakdown, Actionable Checklist */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* Score readout card */}
          <div className={`terminal-panel p-4 border ${result.text ? styles.border : 'border-[#262626]'}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="font-mono text-[11px] text-zinc-400 uppercase tracking-wider mb-1">
                  THREAT SCORE (0–100)
                </div>
                <div className="flex items-baseline gap-2">
                  <span className={`font-mono-tabular text-5xl font-bold tracking-tight ${styles.text}`}>
                    {displayScore}
                  </span>
                  <span className="font-mono text-sm text-zinc-500">/100</span>
                </div>
              </div>
              <div className="text-right">
                <div
                  className={`inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-[4px] border ${styles.border} ${styles.bg} ${styles.text}`}
                >
                  {result.verdict === 'BENIGN' ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : result.verdict === 'SUSPICIOUS' ? (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  {result.verdict}
                </div>
                <div className="font-mono-tabular text-[11px] text-zinc-500 mt-1.5">
                  eval: {result.inferenceMs} ms · 0 B sent
                </div>
              </div>
            </div>

            {/* Score track */}
            <div className="mt-4 h-2.5 w-full bg-[#0D0D0D] border border-[#262626] rounded-[4px] overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${styles.bar}`}
                style={{ width: `${Math.max(result.text ? 2 : 0, displayScore)}%` }}
              />
            </div>

            <p className="mt-3 text-xs leading-relaxed text-zinc-300">{result.recommendation}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={!result.text}
                className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 font-mono text-xs font-semibold px-3 py-2 rounded-[6px] bg-[#00FF87] text-[#0D0D0D] hover:bg-[#33ffa0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {savedNotice ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
                {savedNotice ? 'SAVED TO LEDGER' : 'SAVE TO LOCAL LEDGER'}
              </button>
              <a
                href="https://cybercrime.gov.in"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 font-mono text-xs px-3 py-2 rounded-[6px] border border-[#262626] bg-[#101010] text-zinc-200 hover:border-zinc-500 transition-colors"
              >
                cybercrime.gov.in
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {/* Vector breakdown bars */}
          <div className="terminal-panel p-4">
            <div className="font-mono text-xs text-zinc-300 uppercase tracking-wider mb-3">
              VECTOR BREAKDOWN
            </div>
            <div className="space-y-3">
              {result.vectors.map((v) => {
                const barColor =
                  v.score >= 55
                    ? 'bg-[#FF4365]'
                    : v.score >= 25
                      ? 'bg-[#F59E0B]'
                      : v.score > 0
                        ? 'bg-[#00FF87]'
                        : 'bg-[#262626]';
                return (
                  <div key={v.key}>
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span className="text-zinc-300 font-medium truncate">{v.label}</span>
                      <span className="font-mono-tabular text-[11px] text-zinc-400 shrink-0">
                        {v.score}% ({v.hits} {v.hits === 1 ? 'hit' : 'hits'})
                      </span>
                    </div>
                    <div className="h-2 bg-[#0D0D0D] border border-[#222222] rounded-[3px] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${v.score}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* India Cybercrime Defense Checklist */}
          <div className="terminal-panel p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <PhoneOff className="w-4 h-4 text-[#FF4365]" />
                <span className="font-mono text-xs text-zinc-200 uppercase tracking-wider">
                  INDIA CYBERCRIME DEFENSE CHECKLIST
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopy1930}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#00FF87] border border-[#00FF87]/35 bg-[#00FF87]/10 px-2 py-0.5 rounded-[4px] hover:bg-[#00FF87]/20 transition-colors"
              >
                {copiedId ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                1930
              </button>
            </div>
            <ul className="space-y-2.5">
              {DEFENSE_CHECKLIST.map((item) => (
                <li key={item.id} className="flex items-start gap-2.5 text-xs">
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                      item.critical ? 'text-[#FF4365]' : 'text-[#00FF87]'
                    }`}
                  />
                  <div>
                    <div className="text-zinc-200 font-medium">{item.title}</div>
                    <div className="text-zinc-400 leading-relaxed mt-0.5">{item.detail}</div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
