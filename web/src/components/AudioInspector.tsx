import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  BookmarkPlus,
  Check,
  Mic,
  MicOff,
  Radio,
  Square,
  Upload,
  Waves,
} from 'lucide-react';
import { computeSpectralMetrics, type SpectralMetrics } from '../engine/audioMetrics';
import { createIncidentId } from '../engine/ledger';
import type { IncidentRecord, RiskVerdict } from '../types';

interface AudioInspectorProps {
  onSaveIncident: (record: IncidentRecord) => void;
}

type ActiveMode = 'idle' | 'mic' | 'file' | 'synth-natural' | 'synth-vocoder';

const IDLE_METRICS: SpectralMetrics = {
  spectralFlatness: 0,
  highFreqRolloffHz: 0,
  energyVariance: 0,
  zeroCrossingStability: 0,
  artifactIndex: 0,
  verdict: 'NATURAL HARMONIC',
};

function verdictFromArtifact(index: number): RiskVerdict {
  if (index >= 72) return 'CRITICAL SCAM';
  if (index >= 52) return 'HIGH THREAT';
  if (index >= 35) return 'SUSPICIOUS';
  return 'BENIGN';
}

export const AudioInspector: React.FC<AudioInspectorProps> = ({ onSaveIncident }) => {
  const [mode, setMode] = useState<ActiveMode>('idle');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [sourceLabel, setSourceLabel] = useState<string>('No active audio stream');
  const [metrics, setMetrics] = useState<SpectralMetrics>(IDLE_METRICS);
  const [sampleRate, setSampleRate] = useState<number>(48000);
  const [savedNotice, setSavedNotice] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const cleanupNodesRef = useRef<(() => void) | null>(null);
  const prevEnergiesRef = useRef<number[]>([]);

  const stopAll = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (cleanupNodesRef.current) {
      try {
        cleanupNodesRef.current();
      } catch {
        // Ignore teardown issues
      }
      cleanupNodesRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    prevEnergiesRef.current = [];
    setMode('idle');
    setSourceLabel('Stream stopped — RAM buffer flushed');
  }, []);

  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  // Draw idle grid once on mount
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1F1F1F';
    ctx.lineWidth = 1;
    for (let y = 0; y <= h; y += h / 4) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x <= w; x += w / 8) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.fillStyle = '#52525B';
    ctx.font = '12px "JetBrains Mono", monospace';
    ctx.fillText('// SELECT MIC, AUDIO FILE, OR REAL-TIME SYNTH DEMO TO START FFT INSPECTION', 18, h / 2);
  }, []);

  const startRenderLoop = useCallback((ctxAudio: AudioContext, analyser: AnalyserNode) => {
    const freqData = new Uint8Array(analyser.frequencyBinCount);
    const timeData = new Uint8Array(analyser.fftSize);
    let lastMetricUpdate = 0;

    const draw = (now: number) => {
      rafRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      const canvas = canvasRef.current;
      if (canvas) {
        const g = canvas.getContext('2d');
        if (g) {
          const w = canvas.width;
          const h = canvas.height;
          g.fillStyle = '#0D0D0D';
          g.fillRect(0, 0, w, h);

          // Horizontal dB guide lines
          g.strokeStyle = '#1A1A1A';
          g.lineWidth = 1;
          for (let i = 1; i < 4; i++) {
            const y = (h / 4) * i;
            g.beginPath();
            g.moveTo(0, y);
            g.lineTo(w, y);
            g.stroke();
          }

          // FFT Spectrum bars (focus on 0..11kHz speech+artifact range)
          const visibleBins = Math.min(freqData.length, 160);
          const barW = w / visibleBins;
          for (let i = 0; i < visibleBins; i++) {
            const val = freqData[i] / 255;
            const barH = val * (h - 32);
            const freqHz = (i / freqData.length) * (ctxAudio.sampleRate / 2);
            // High-frequency vocoder anomaly shelf highlighted subtly
            if (freqHz > 7800 && val > 0.25) {
              g.fillStyle = '#FF4365';
            } else if (freqHz > 4200 && val > 0.35) {
              g.fillStyle = '#F59E0B';
            } else {
              g.fillStyle = '#00FF87';
            }
            g.fillRect(i * barW, h - 22 - barH, Math.max(1.5, barW - 1), barH);
          }

          // Waveform trace overlay across top band
          g.strokeStyle = 'rgba(229, 229, 229, 0.55)';
          g.lineWidth = 1.5;
          g.beginPath();
          const slice = w / timeData.length;
          for (let i = 0; i < timeData.length; i++) {
            const v = (timeData[i] - 128) / 128;
            const y = 38 + v * 26;
            if (i === 0) g.moveTo(0, y);
            else g.lineTo(i * slice, y);
          }
          g.stroke();

          // Axis labels
          g.fillStyle = '#71717A';
          g.font = '10px "JetBrains Mono", monospace';
          g.fillText('0 Hz', 6, h - 7);
          const maxHz = Math.round(((visibleBins / freqData.length) * (ctxAudio.sampleRate / 2)) / 1000);
          g.fillText(`${Math.round(maxHz / 2)} kHz`, w / 2 - 18, h - 7);
          g.fillText(`${maxHz} kHz`, w - 46, h - 7);
        }
      }

      // Throttle React metric updates to ~10 Hz
      if (now - lastMetricUpdate > 100) {
        lastMetricUpdate = now;
        const m = computeSpectralMetrics(freqData, timeData, ctxAudio.sampleRate, prevEnergiesRef.current);
        setMetrics(m);
      }
    };

    rafRef.current = requestAnimationFrame(draw);
  }, []);

  const setupContext = (): { audioCtx: AudioContext; analyser: AnalyserNode } => {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const audioCtx = new AudioCtx();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.72;
    audioCtxRef.current = audioCtx;
    analyserRef.current = analyser;
    setSampleRate(audioCtx.sampleRate);
    return { audioCtx, analyser };
  };

  const handleStartMic = async () => {
    stopAll();
    setErrorMsg('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const { audioCtx, analyser } = setupContext();
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);
      // Do NOT route mic to destination to prevent feedback loop
      cleanupNodesRef.current = () => source.disconnect();
      setMode('mic');
      setSourceLabel('Live Microphone Input (Local FFT Only)');
      startRenderLoop(audioCtx, analyser);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Microphone access unavailable: ${err.message}. Try the synth demos or upload an audio file.`
          : 'Microphone permission denied.'
      );
      setMode('idle');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    stopAll();
    setErrorMsg('');
    try {
      const buffer = await file.arrayBuffer();
      const { audioCtx, analyser } = setupContext();
      const audioBuffer = await audioCtx.decodeAudioData(buffer);
      const src = audioCtx.createBufferSource();
      src.buffer = audioBuffer;
      src.loop = true;
      src.connect(analyser);
      analyser.connect(audioCtx.destination);
      src.start(0);
      cleanupNodesRef.current = () => {
        try {
          src.stop();
        } catch {
          // Already stopped
        }
        src.disconnect();
      };
      setMode('file');
      setSourceLabel(`File: ${file.name} (${audioBuffer.duration.toFixed(1)}s)`);
      startRenderLoop(audioCtx, analyser);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Failed to decode audio file: ${err.message}`
          : 'Unsupported or corrupted audio file.'
      );
      setMode('idle');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSynthDemo = (kind: 'natural' | 'vocoder') => {
    stopAll();
    setErrorMsg('');
    const { audioCtx, analyser } = setupContext();
    const masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.14;
    masterGain.connect(analyser);
    analyser.connect(audioCtx.destination);

    const stopCallbacks: Array<() => void> = [];

    if (kind === 'natural') {
      // Simulate organic human speech: warm fundamental (140 Hz) + natural harmonics + slow prosody/vibrato
      const f0 = audioCtx.createOscillator();
      f0.type = 'sawtooth';
      f0.frequency.value = 148;

      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      lfo.frequency.value = 4.6;
      lfoGain.gain.value = 6.5;
      lfo.connect(lfoGain);
      lfoGain.connect(f0.frequency);

      // Vowel formant shaping filter modulated slowly
      const formant1 = audioCtx.createBiquadFilter();
      formant1.type = 'bandpass';
      formant1.frequency.value = 680;
      formant1.Q.value = 2.8;

      const envLfo = audioCtx.createOscillator();
      const envGain = audioCtx.createGain();
      envLfo.frequency.value = 1.9;
      envGain.gain.value = 340;
      envLfo.connect(envGain);
      envGain.connect(formant1.frequency);

      const ampMod = audioCtx.createGain();
      ampMod.gain.value = 0.65;
      const ampLfo = audioCtx.createOscillator();
      const ampLfoGain = audioCtx.createGain();
      ampLfo.frequency.value = 2.4;
      ampLfoGain.gain.value = 0.32;
      ampLfo.connect(ampLfoGain);
      ampLfoGain.connect(ampMod.gain);

      f0.connect(formant1);
      formant1.connect(ampMod);
      ampMod.connect(masterGain);

      f0.start();
      lfo.start();
      envLfo.start();
      ampLfo.start();

      stopCallbacks.push(() => {
        f0.stop();
        lfo.stop();
        envLfo.stop();
        ampLfo.stop();
      });

      setMode('synth-natural');
      setSourceLabel('Demo Synth: Natural Speech Harmonic Formant (148 Hz F0)');
    } else {
      // Simulate synthetic AI vocoder artifact: metallic buzzing carrier + flat HF noise floor + robotic periodicity
      const carrier = audioCtx.createOscillator();
      carrier.type = 'square';
      carrier.frequency.value = 220;

      const buzz = audioCtx.createOscillator();
      buzz.type = 'sawtooth';
      buzz.frequency.value = 4120;
      const buzzGain = audioCtx.createGain();
      buzzGain.gain.value = 0.32;

      const hfTone = audioCtx.createOscillator();
      hfTone.type = 'sine';
      hfTone.frequency.value = 9800;
      const hfGain = audioCtx.createGain();
      hfGain.gain.value = 0.25;

      // White noise high-shelf to simulate vocoder spectral flatness
      const noiseBuf = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = audioCtx.createBufferSource();
      noise.buffer = noiseBuf;
      noise.loop = true;

      const hp = audioCtx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1800;
      const noiseGain = audioCtx.createGain();
      noiseGain.gain.value = 0.65;

      const carrierGain = audioCtx.createGain();
      carrierGain.gain.value = 0.35;

      carrier.connect(carrierGain);
      carrierGain.connect(masterGain);
      buzz.connect(buzzGain);
      buzzGain.connect(masterGain);
      hfTone.connect(hfGain);
      hfGain.connect(masterGain);
      noise.connect(hp);
      hp.connect(noiseGain);
      noiseGain.connect(masterGain);

      carrier.start();
      buzz.start();
      hfTone.start();
      noise.start();

      stopCallbacks.push(() => {
        carrier.stop();
        buzz.stop();
        hfTone.stop();
        noise.stop();
      });

      setMode('synth-vocoder');
      setSourceLabel('Demo Synth: Synthetic Vocoder Artifact (HF Shelf + Flat Noise Floor)');
    }

    cleanupNodesRef.current = () => {
      stopCallbacks.forEach((fn) => fn());
      masterGain.disconnect();
    };
    startRenderLoop(audioCtx, analyser);
  };

  const handleSaveSnapshot = () => {
    const score = metrics.artifactIndex;
    const record: IncidentRecord = {
      id: createIncidentId(),
      createdAt: new Date().toISOString(),
      source: 'AUDIO_INSPECTOR',
      title: `Voice Spectral Snapshot (${metrics.verdict})`,
      channel: sourceLabel,
      score,
      verdict: verdictFromArtifact(score),
      excerpt: `Flatness=${metrics.spectralFlatness} | Rolloff=${metrics.highFreqRolloffHz}Hz | EnergyVar=${metrics.energyVariance} | ZCR-Stab=${metrics.zeroCrossingStability}%`,
      flaggedSignals: [
        `flatness:${metrics.spectralFlatness}`,
        `rolloff:${metrics.highFreqRolloffHz}Hz`,
        `zcr:${metrics.zeroCrossingStability}%`,
      ],
      bytesUploaded: 0,
      metrics: {
        spectralFlatness: metrics.spectralFlatness,
        rolloffHz: metrics.highFreqRolloffHz,
        energyVariance: metrics.energyVariance,
        zcrStability: metrics.zeroCrossingStability,
      },
    };
    onSaveIncident(record);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2400);
  };

  const anomalyColor =
    metrics.artifactIndex >= 65
      ? 'text-[#FF4365]'
      : metrics.artifactIndex >= 38
        ? 'text-[#F59E0B]'
        : 'text-[#00FF87]';

  const anomalyBorder =
    metrics.artifactIndex >= 65
      ? 'border-[#FF4365]/60'
      : metrics.artifactIndex >= 38
        ? 'border-[#F59E0B]/50'
        : 'border-[#00FF87]/40';

  return (
    <div className="space-y-5">
      {/* Control strip */}
      <div className="terminal-panel p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Waves className="w-4 h-4 text-[#00FF87]" />
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-300">
              WEB AUDIO API // FFT SPECTRAL &amp; DEEPFAKE ARTIFACT INSPECTOR
            </span>
          </div>
          <span className="font-mono text-[11px] text-zinc-400">
            SR: {Math.round(sampleRate / 1000)} kHz · FFT: 2048 · 0 KB EGRESS
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={mode === 'mic' ? stopAll : handleStartMic}
            className={`inline-flex items-center justify-center gap-2 font-mono text-xs px-3 py-2.5 rounded-[6px] border transition-colors ${
              mode === 'mic'
                ? 'bg-[#FF4365]/15 border-[#FF4365] text-[#FF4365]'
                : 'bg-[#101010] border-[#262626] text-zinc-200 hover:border-[#00FF87]'
            }`}
          >
            {mode === 'mic' ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#00FF87]" />}
            {mode === 'mic' ? 'Stop Mic' : 'Live Microphone'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex items-center justify-center gap-2 font-mono text-xs px-3 py-2.5 rounded-[6px] border transition-colors ${
              mode === 'file'
                ? 'bg-[#00FF87]/15 border-[#00FF87] text-[#00FF87]'
                : 'bg-[#101010] border-[#262626] text-zinc-200 hover:border-[#00FF87]'
            }`}
          >
            <Upload className="w-3.5 h-3.5 text-[#00FF87]" />
            Upload Audio
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".wav,.mp3,.m4a,audio/*"
            onChange={handleFileUpload}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => (mode === 'synth-natural' ? stopAll() : handleSynthDemo('natural'))}
            className={`inline-flex items-center justify-center gap-2 font-mono text-xs px-3 py-2.5 rounded-[6px] border transition-colors ${
              mode === 'synth-natural'
                ? 'bg-[#00FF87]/15 border-[#00FF87] text-[#00FF87]'
                : 'bg-[#101010] border-[#262626] text-zinc-200 hover:border-[#00FF87]'
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#00FF87]" />
            Natural Demo
          </button>

          <button
            type="button"
            onClick={() => (mode === 'synth-vocoder' ? stopAll() : handleSynthDemo('vocoder'))}
            className={`inline-flex items-center justify-center gap-2 font-mono text-xs px-3 py-2.5 rounded-[6px] border transition-colors ${
              mode === 'synth-vocoder'
                ? 'bg-[#FF4365]/15 border-[#FF4365] text-[#FF4365]'
                : 'bg-[#101010] border-[#262626] text-zinc-200 hover:border-[#FF4365]'
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-[#FF4365]" />
            Vocoder Demo
          </button>

          <button
            type="button"
            onClick={stopAll}
            disabled={mode === 'idle'}
            className="inline-flex items-center justify-center gap-2 font-mono text-xs px-3 py-2.5 rounded-[6px] border border-[#262626] bg-[#101010] text-zinc-400 hover:text-white hover:border-zinc-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            <Square className="w-3 h-3" />
            Flush &amp; Stop
          </button>
        </div>

        {errorMsg && (
          <div className="mt-3 font-mono text-xs text-[#FF4365] bg-[#FF4365]/10 border border-[#FF4365]/40 px-3 py-2 rounded-[4px]">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Visualizer + Live Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 terminal-panel p-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  mode === 'idle' ? 'bg-zinc-600' : 'bg-[#00FF87] animate-pulse'
                }`}
              />
              <span className="font-mono text-xs text-zinc-300 truncate">{sourceLabel}</span>
            </div>
            <div className="flex items-center gap-3 font-mono text-[10px] text-zinc-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 bg-[#00FF87] rounded-[1px]" /> Speech Band
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 bg-[#F59E0B] rounded-[1px]" /> Upper Harmonics
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 bg-[#FF4365] rounded-[1px]" /> HF Artifact Shelf
              </span>
            </div>
          </div>
          <div className="rounded-[6px] overflow-hidden border border-[#222222] bg-[#0D0D0D]">
            <canvas
              ref={canvasRef}
              width={860}
              height={310}
              className="w-full h-[220px] sm:h-[290px] block"
            />
          </div>
          <p className="mt-2.5 text-xs text-zinc-400 leading-relaxed">
            Analyzes raw browser PCM buffers locally using <code className="font-mono text-[#00FF87]">AnalyserNode</code> FFT bins.
            No audio leaves your device. Use <strong>Natural Demo</strong> vs <strong>Vocoder Demo</strong> to compare harmonic speech formants against synthetic high-frequency vocoder shelves.
          </p>
        </div>

        <div className="lg:col-span-4 space-y-4 min-w-0">
          <div className={`terminal-panel p-4 border ${mode === 'idle' ? 'border-[#262626]' : anomalyBorder}`}>
            <div className="font-mono text-[11px] text-zinc-400 uppercase tracking-wider mb-1">
              ARTIFACT ANOMALY INDEX
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span className={`font-mono-tabular text-5xl font-bold ${anomalyColor}`}>
                  {metrics.artifactIndex}
                </span>
                <span className="font-mono text-sm text-zinc-500">/100</span>
              </div>
              <span className={`font-mono text-[11px] font-semibold ${anomalyColor}`}>
                {metrics.verdict}
              </span>
            </div>
            <div className="mt-3 h-2.5 bg-[#0D0D0D] border border-[#222222] rounded-[4px] overflow-hidden">
              <div
                className={`h-full transition-all duration-150 ${
                  metrics.artifactIndex >= 65
                    ? 'bg-[#FF4365]'
                    : metrics.artifactIndex >= 38
                      ? 'bg-[#F59E0B]'
                      : 'bg-[#00FF87]'
                }`}
                style={{ width: `${metrics.artifactIndex}%` }}
              />
            </div>

            <button
              type="button"
              onClick={handleSaveSnapshot}
              disabled={mode === 'idle'}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 font-mono text-xs font-semibold px-3 py-2 rounded-[6px] bg-[#00FF87] text-[#0D0D0D] hover:bg-[#33ffa0] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {savedNotice ? <Check className="w-3.5 h-3.5" /> : <BookmarkPlus className="w-3.5 h-3.5" />}
              {savedNotice ? 'SNAPSHOT SAVED' : 'SAVE SPECTRAL SNAPSHOT'}
            </button>
          </div>

          {/* Real FFT-derived metrics grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="terminal-panel p-3.5">
              <div className="font-mono text-[10px] text-zinc-500 uppercase tracking-wider">
                Spectral Flatness
              </div>
              <div className="font-mono-tabular text-xl font-semibold text-zinc-100 mt-1">
                {metrics.spectralFlatness.toFixed(3)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Wiener entropy (0–1)</div>
            </div>

            <div className="terminal-panel p-3.5">
              <div className="font-mono text-[10px] text-zinc-500 uppercase tracking-wider">
                HF Rolloff (85%)
              </div>
              <div className="font-mono-tabular text-xl font-semibold text-zinc-100 mt-1">
                {metrics.highFreqRolloffHz}
                <span className="text-xs text-zinc-500 ml-1">Hz</span>
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Energy cutoff point</div>
            </div>

            <div className="terminal-panel p-3.5">
              <div className="font-mono text-[10px] text-zinc-500 uppercase tracking-wider">
                Energy Variance
              </div>
              <div className="font-mono-tabular text-xl font-semibold text-zinc-100 mt-1">
                {metrics.energyVariance.toFixed(3)}
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Prosody dynamics</div>
            </div>

            <div className="terminal-panel p-3.5">
              <div className="font-mono text-[10px] text-zinc-500 uppercase tracking-wider">
                ZCR Stability
              </div>
              <div className="font-mono-tabular text-xl font-semibold text-zinc-100 mt-1">
                {metrics.zeroCrossingStability}
                <span className="text-xs text-zinc-500 ml-0.5">%</span>
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">Periodicity uniformity</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
