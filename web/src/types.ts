export type RiskVerdict = 'BENIGN' | 'SUSPICIOUS' | 'HIGH THREAT' | 'CRITICAL SCAM';

export type VectorKey =
  | 'digital_arrest'
  | 'hinglish_coercion'
  | 'financial_otp'
  | 'phishing_apk';

export interface VectorMeta {
  key: VectorKey;
  label: string;
  shortLabel: string;
  description: string;
  weightCap: number;
}

export interface ThreatMatch {
  phrase: string;
  start: number;
  end: number;
  vector: VectorKey;
  weight: number;
  reason: string;
}

export interface VectorBreakdown {
  key: VectorKey;
  label: string;
  shortLabel: string;
  score: number; // 0..100 normalized
  rawWeight: number;
  hits: number;
  matchedTerms: string[];
}

export interface ThreatAnalysisResult {
  text: string;
  score: number; // 0..100
  verdict: RiskVerdict;
  matches: ThreatMatch[];
  vectors: VectorBreakdown[];
  inferenceMs: number;
  wordCount: number;
  languageHint: 'EN' | 'HI-EN' | 'MIXED';
  bytesUploaded: 0;
  recommendation: string;
}

export interface ScamPreset {
  id: string;
  label: string;
  channel: string;
  language: 'EN' | 'HI-EN' | 'MIXED';
  callerHint: string;
  sample: string;
}

export type IncidentSource = 'TEXT_ANALYZER' | 'AUDIO_INSPECTOR';

export interface IncidentRecord {
  id: string;
  createdAt: string;
  source: IncidentSource;
  title: string;
  channel: string;
  score: number;
  verdict: RiskVerdict;
  excerpt: string;
  flaggedSignals: string[];
  bytesUploaded: 0;
  metrics?: {
    spectralFlatness?: number;
    rolloffHz?: number;
    zcrStability?: number;
    energyVariance?: number;
    inferenceMs?: number;
  };
}
