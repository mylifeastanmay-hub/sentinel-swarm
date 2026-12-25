export interface SpectralMetrics {
  spectralFlatness: number; // 0..1 (higher => noise/flat vocoder floor)
  highFreqRolloffHz: number; // Hz where 85% cumulative energy sits
  energyVariance: number; // Normalized variance across frames
  zeroCrossingStability: number; // 0..100 (100 => hyper-uniform synthetic crossings)
  artifactIndex: number; // 0..100 anomaly index
  verdict: 'NATURAL HARMONIC' | 'BORDERLINE / MIXED' | 'SYNTHETIC ARTIFACT';
}

export function computeSpectralMetrics(
  freqData: Uint8Array,
  timeData: Uint8Array,
  sampleRate: number,
  prevEnergies: number[]
): SpectralMetrics {
  const binCount = freqData.length;
  const nyquist = sampleRate / 2;

  // Convert dB-ish Uint8 magnitudes (0..255) to positive linear energy approximations
  let sumPower = 0;
  let logSum = 0;
  let activeBins = 0;
  const eps = 1e-6;

  for (let i = 1; i < binCount; i++) {
    const norm = freqData[i] / 255;
    const mag = norm + eps;
    const power = mag * mag;
    sumPower += power;
    logSum += Math.log(mag);
    if (norm > 0.02) activeBins += 1;
  }

  // Spectral Flatness (Wiener entropy): geometric mean / arithmetic mean of magnitudes
  let sumMag = 0;
  for (let i = 1; i < binCount; i++) {
    sumMag += freqData[i] / 255 + eps;
  }
  const n = Math.max(1, binCount - 1);
  const geomMean = Math.exp(logSum / n);
  const arithMean = sumMag / n;
  const spectralFlatness = Math.max(0, Math.min(1, geomMean / Math.max(arithMean, eps)));

  // High-Frequency Rolloff (85% cumulative spectral energy)
  const threshold = sumPower * 0.85;
  let cumulative = 0;
  let rolloffBin = 0;
  for (let i = 1; i < binCount; i++) {
    const norm = freqData[i] / 255 + eps;
    cumulative += norm * norm;
    if (cumulative >= threshold) {
      rolloffBin = i;
      break;
    }
  }
  const highFreqRolloffHz = Math.round((rolloffBin / Math.max(1, binCount)) * nyquist);

  // Frame RMS energy & rolling energy variance
  let sqSum = 0;
  let zeroCrossings = 0;
  let prevSign = timeData[0] >= 128 ? 1 : -1;
  const segmentCrossings: number[] = [];
  const segLen = Math.max(16, Math.floor(timeData.length / 8));
  let segCount = 0;

  for (let i = 0; i < timeData.length; i++) {
    const centered = (timeData[i] - 128) / 128;
    sqSum += centered * centered;
    const sign = centered >= 0 ? 1 : -1;
    if (sign !== prevSign) {
      zeroCrossings += 1;
      segCount += 1;
      prevSign = sign;
    }
    if ((i + 1) % segLen === 0) {
      segmentCrossings.push(segCount);
      segCount = 0;
    }
  }
  const rms = Math.sqrt(sqSum / Math.max(1, timeData.length));
  prevEnergies.push(rms);
  if (prevEnergies.length > 48) {
    prevEnergies.shift();
  }

  const meanE = prevEnergies.reduce((a, b) => a + b, 0) / Math.max(1, prevEnergies.length);
  const varE =
    prevEnergies.reduce((a, b) => a + (b - meanE) * (b - meanE), 0) /
    Math.max(1, prevEnergies.length);
  const energyVariance = Number(Math.min(1, varE * 45).toFixed(3));

  // Zero-Crossing Stability (high uniformity across sub-frames can signal vocoder periodicity)
  let zcrStability = 50;
  if (segmentCrossings.length > 1 && zeroCrossings > 0) {
    const meanSeg = segmentCrossings.reduce((a, b) => a + b, 0) / segmentCrossings.length;
    const segStd = Math.sqrt(
      segmentCrossings.reduce((a, b) => a + (b - meanSeg) * (b - meanSeg), 0) /
        segmentCrossings.length
    );
    const cv = segStd / Math.max(0.5, meanSeg); // coefficient of variation
    zcrStability = Math.round(Math.max(0, Math.min(100, (1 - cv / 1.2) * 100)));
  }

  // Silence guard so idle mic doesn't trigger false positives
  if (activeBins < 6 && rms < 0.015) {
    return {
      spectralFlatness: 0,
      highFreqRolloffHz: 0,
      energyVariance: 0,
      zeroCrossingStability: 0,
      artifactIndex: 0,
      verdict: 'NATURAL HARMONIC',
    };
  }

  // Heuristic Artifact Anomaly Index combining flatness, abrupt HF rolloff/shelf,
  // low natural micro-prosody variance, and hyper-uniform ZCR
  const flatnessComponent = Math.min(1, Math.max(0, (spectralFlatness - 0.14) / 0.52)) * 38;
  const rolloffUnusual =
    highFreqRolloffHz > 9500 || (highFreqRolloffHz > 0 && highFreqRolloffHz < 2200)
      ? 24
      : highFreqRolloffHz > 6800
        ? 14
        : 4;
  const lowVariancePenalty = (1 - Math.min(1, energyVariance / 0.35)) * 18;
  const zcrUniformityPenalty = Math.max(0, (zcrStability - 62) / 38) * 20;

  const artifactIndex = Math.round(
    Math.max(0, Math.min(100, flatnessComponent + rolloffUnusual + lowVariancePenalty + zcrUniformityPenalty))
  );

  const verdict =
    artifactIndex >= 65
      ? 'SYNTHETIC ARTIFACT'
      : artifactIndex >= 38
        ? 'BORDERLINE / MIXED'
        : 'NATURAL HARMONIC';

  return {
    spectralFlatness: Number(spectralFlatness.toFixed(3)),
    highFreqRolloffHz,
    energyVariance,
    zeroCrossingStability: zcrStability,
    artifactIndex,
    verdict,
  };
}
