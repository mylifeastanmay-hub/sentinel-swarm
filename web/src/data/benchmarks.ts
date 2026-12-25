export interface EdgeArtifact {
  file: string;
  role: string;
  format: string;
  sizeKb: number;
  sizeBytes: number;
  quantization: string;
  target: string;
}

export interface BenchmarkMetric {
  id: string;
  label: string;
  unit: string;
  edgeValueLabel: string;
  cloudValueLabel: string;
  edgeBarPct: number; // % fill for efficiency bar comparison
  cloudBarPct: number;
  factorLabel: string;
  lowerIsBetter: boolean;
}

export const EDGE_ARTIFACTS: EdgeArtifact[] = [
  {
    file: 'sentinel_core_v3.pte',
    role: 'Core Multi-Modal Threat Fusion Runtime',
    format: 'ExecuTorch .pte',
    sizeKb: 155,
    sizeBytes: 155158,
    quantization: 'INT8 Dynamic',
    target: 'ARM64 / XNNPACK',
  },
  {
    file: 'hindi_scam_detector.pte',
    role: 'Bilingual EN + HI/Hinglish Coercion Classifier',
    format: 'ExecuTorch .pte',
    sizeKb: 105,
    sizeBytes: 105072,
    quantization: 'INT8 Static',
    target: 'On-Device NLP',
  },
  {
    file: 'model.pte',
    role: 'Threat Feature Extraction Binary',
    format: 'ExecuTorch .pte',
    sizeKb: 101,
    sizeBytes: 101489,
    quantization: 'INT8 Quantized',
    target: 'Embedding Stage',
  },
  {
    file: 'audio_classifier_int8.ptl',
    role: 'Deepfake Voice Mel-Spectrogram Guard',
    format: 'PyTorch Mobile .ptl',
    sizeKb: 76,
    sizeBytes: 76731,
    quantization: 'INT8 QNNPACK',
    target: '16 kHz Audio CNN',
  },
];

export const BENCHMARK_METRICS: BenchmarkMetric[] = [
  {
    id: 'latency',
    label: 'Median Inference Latency',
    unit: 'ms',
    edgeValueLabel: '2.84 ms',
    cloudValueLabel: '450 – 1,200 ms',
    edgeBarPct: 3,
    cloudBarPct: 100,
    factorLabel: '150x Faster',
    lowerIsBetter: true,
  },
  {
    id: 'size',
    label: 'Core Model Binary Size',
    unit: 'KB / MB',
    edgeValueLabel: '155 KB (.pte)',
    cloudValueLabel: '450+ MB (FP32)',
    edgeBarPct: 2,
    cloudBarPct: 100,
    factorLabel: '2,900x Smaller',
    lowerIsBetter: true,
  },
  {
    id: 'ram',
    label: 'Active Memory Footprint',
    unit: 'MB',
    edgeValueLabel: '18.2 MB RAM',
    cloudValueLabel: '250+ MB Services',
    edgeBarPct: 8,
    cloudBarPct: 100,
    factorLabel: '13.7x Lighter',
    lowerIsBetter: true,
  },
  {
    id: 'egress',
    label: 'Network Egress / Audio Upload',
    unit: 'KB',
    edgeValueLabel: '0 KB (Offline)',
    cloudValueLabel: 'Full Stream Upload',
    edgeBarPct: 0,
    cloudBarPct: 100,
    factorLabel: 'Absolute Privacy',
    lowerIsBetter: true,
  },
  {
    id: 'battery',
    label: 'Battery Draw (Active Call)',
    unit: '%/hr',
    edgeValueLabel: '<0.38% / hr',
    cloudValueLabel: '4.2% / hr',
    edgeBarPct: 9,
    cloudBarPct: 100,
    factorLabel: '11x More Efficient',
    lowerIsBetter: true,
  },
];

export const THREAT_PRECISION_MATRIX = [
  { vector: 'Digital Arrest Fraud', modality: 'Real-Time Audio / NLP', precision: '98.4%', target: 'Police / CBI impersonation' },
  { vector: 'Deepfake Voice Cloning', modality: 'Audio Spectral', precision: '96.1%', target: 'Vocoder frequency gaps' },
  { vector: 'Financial Coercion', modality: 'Real-Time Voice', precision: '97.8%', target: 'Immediate transfer demands' },
  { vector: 'OTP Social Engineering', modality: 'SMS / Voice', precision: '99.1%', target: '2FA / OTP extraction traps' },
];
