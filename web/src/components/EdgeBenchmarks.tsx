import React from 'react';
import { Cpu, HardDrive, Lock, ArrowRight, Zap } from 'lucide-react';
import {
  BENCHMARK_METRICS,
  EDGE_ARTIFACTS,
  THREAT_PRECISION_MATRIX,
} from '../data/benchmarks';

export const EdgeBenchmarks: React.FC = () => {
  const totalBytes = EDGE_ARTIFACTS.reduce((acc, a) => acc + a.sizeBytes, 0);
  const totalKb = Math.round(totalBytes / 1024);

  return (
    <div className="space-y-5">
      {/* Architecture Flow Strip */}
      <div className="terminal-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#00FF87]" />
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
              ZERO-CLOUD EXECUTORCH INT8 INFERENCE PIPELINE
            </span>
          </div>
          <span className="font-mono text-[11px] text-zinc-400">
            ARM64 BENCHMARK: PIXEL 8a / TENSOR G3
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5 items-stretch">
          {[
            { step: '01', name: '16 kHz PCM Capture', detail: 'Volatile RAM ring buffer' },
            { step: '02', name: 'Silero VAD Filter', detail: 'Drops silence immediately' },
            { step: '03', name: 'INT8 Feature Stage', detail: 'model.pte (101 KB)' },
            { step: '04', name: 'Dual Edge Classifiers', detail: 'NLP + Mel-Spec CNN' },
            { step: '05', name: 'Local Verdict & Flush', detail: '0 KB upload · DPDP safe' },
          ].map((node, i, arr) => (
            <div key={node.step} className="flex items-center gap-2">
              <div className="terminal-subtle p-3 flex-1 min-w-0 h-full">
                <div className="font-mono text-[10px] text-[#00FF87] mb-1">STAGE {node.step}</div>
                <div className="text-xs font-semibold text-zinc-100 leading-snug">{node.name}</div>
                <div className="font-mono text-[10px] text-zinc-500 mt-1">{node.detail}</div>
              </div>
              {i < arr.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600 hidden md:block shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Horizontal Benchmarks vs Cloud FP32 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 terminal-panel p-4 sm:p-5 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#00FF87]" />
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                EXECUTORCH INT8 VS CLOUD FP32 API
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 text-zinc-300">
                <span className="w-2.5 h-2.5 bg-[#00FF87] rounded-[2px]" /> Sentinel Swarm INT8
              </span>
              <span className="inline-flex items-center gap-1.5 text-zinc-400">
                <span className="w-2.5 h-2.5 bg-[#3F3F46] rounded-[2px]" /> Cloud FP32
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {BENCHMARK_METRICS.map((b) => (
              <div key={b.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-zinc-200">{b.label}</span>
                  <span className="font-mono text-[11px] text-[#00FF87] bg-[#00FF87]/10 border border-[#00FF87]/30 px-2 py-0.5 rounded-[4px]">
                    {b.factorLabel}
                  </span>
                </div>

                {/* Edge Bar */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-[#00FF87] w-16 shrink-0">INT8</span>
                  <div className="flex-1 h-2.5 bg-[#0D0D0D] border border-[#222222] rounded-[3px] overflow-hidden">
                    <div
                      className="h-full bg-[#00FF87]"
                      style={{ width: `${Math.max(b.edgeBarPct === 0 ? 1 : b.edgeBarPct, 1)}%` }}
                    />
                  </div>
                  <span className="font-mono-tabular text-[11px] text-zinc-100 w-28 sm:w-32 text-right shrink-0">
                    {b.edgeValueLabel}
                  </span>
                </div>

                {/* Cloud Bar */}
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-zinc-500 w-16 shrink-0">CLOUD</span>
                  <div className="flex-1 h-2.5 bg-[#0D0D0D] border border-[#222222] rounded-[3px] overflow-hidden">
                    <div className="h-full bg-[#3F3F46]" style={{ width: `${b.cloudBarPct}%` }} />
                  </div>
                  <span className="font-mono-tabular text-[11px] text-zinc-400 w-28 sm:w-32 text-right shrink-0">
                    {b.cloudValueLabel}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Artifact Inventory */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          <div className="terminal-panel p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#00FF87]" />
                <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                  REPO MODEL ARTIFACTS
                </span>
              </div>
              <span className="font-mono-tabular text-[11px] text-[#00FF87]">
                TOTAL: {totalKb} KB
              </span>
            </div>

            <div className="space-y-2.5">
              {EDGE_ARTIFACTS.map((art) => (
                <div key={art.file} className="terminal-subtle p-3">
                  <div className="flex items-center justify-between gap-2">
                    <code className="font-mono text-xs text-[#00FF87] font-medium truncate">
                      {art.file}
                    </code>
                    <span className="font-mono-tabular text-xs font-semibold text-zinc-200 shrink-0">
                      {art.sizeKb} KB
                    </span>
                  </div>
                  <div className="text-xs text-zinc-400 mt-1">{art.role}</div>
                  <div className="flex flex-wrap items-center gap-2 mt-2 font-mono text-[10px] text-zinc-500">
                    <span className="px-1.5 py-0.5 rounded-[3px] border border-[#262626] bg-[#141414]">
                      {art.quantization}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-[3px] border border-[#262626] bg-[#141414]">
                      {art.target}
                    </span>
                    <span>{art.sizeBytes.toLocaleString()} bytes</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="terminal-panel p-4">
            <div className="flex items-center gap-2 mb-2">
              <Lock className="w-4 h-4 text-[#00FF87]" />
              <span className="font-mono text-xs uppercase tracking-wider text-zinc-200">
                PRIVACY &amp; COMPLIANCE
              </span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Designed for strict zero-knowledge operation in alignment with India&apos;s{' '}
              <span className="text-zinc-200 font-medium">DPDP Act 2023</span> and{' '}
              <span className="text-zinc-200 font-medium">GDPR Article 25</span>. Audio and text buffers are processed exclusively in volatile client RAM.
            </p>
          </div>
        </div>
      </div>

      {/* Threat Precision Matrix */}
      <div className="terminal-panel p-4 sm:p-5 overflow-x-auto">
        <div className="font-mono text-xs uppercase tracking-wider text-zinc-200 mb-3">
          THREAT VECTOR PRECISION MATRIX
        </div>
        <table className="w-full text-left border-collapse min-w-[560px]">
          <thead>
            <tr className="border-b border-[#262626] font-mono text-[11px] text-zinc-500 uppercase">
              <th className="py-2 pr-4">Threat Vector</th>
              <th className="py-2 pr-4">Modality</th>
              <th className="py-2 pr-4">Verification Target</th>
              <th className="py-2 text-right">Precision</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1E1E1E] text-xs">
            {THREAT_PRECISION_MATRIX.map((row) => (
              <tr key={row.vector} className="hover:bg-[#181818]">
                <td className="py-2.5 pr-4 font-medium text-zinc-100">{row.vector}</td>
                <td className="py-2.5 pr-4 font-mono text-zinc-400">{row.modality}</td>
                <td className="py-2.5 pr-4 text-zinc-400">{row.target}</td>
                <td className="py-2.5 text-right font-mono-tabular font-semibold text-[#00FF87]">
                  {row.precision}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
