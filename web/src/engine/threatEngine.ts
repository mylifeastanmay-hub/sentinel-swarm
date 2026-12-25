import type {
  RiskVerdict,
  ScamPreset,
  ThreatAnalysisResult,
  ThreatMatch,
  VectorBreakdown,
  VectorKey,
  VectorMeta,
} from '../types';

export const VECTOR_META: Record<VectorKey, VectorMeta> = {
  digital_arrest: {
    key: 'digital_arrest',
    label: 'Digital Arrest & Impersonation',
    shortLabel: 'DIGITAL ARREST',
    description: 'Fake CBI, ED, Customs, Cyber Police, TRAI, or judicial video-warrant threats.',
    weightCap: 68,
  },
  hinglish_coercion: {
    key: 'hinglish_coercion',
    label: 'Hindi / Hinglish Coercion',
    shortLabel: 'HI-EN COERCION',
    description: 'Urgency, intimidation, and compliance pressure in Hindi / Hinglish.',
    weightCap: 62,
  },
  financial_otp: {
    key: 'financial_otp',
    label: 'Financial / OTP Extraction',
    shortLabel: 'FIN / OTP',
    description: 'Direct requests for OTP, CVV, UPI PIN, safe-account transfers, or urgency fees.',
    weightCap: 62,
  },
  phishing_apk: {
    key: 'phishing_apk',
    label: 'Malicious APK / Phishing URL',
    shortLabel: 'APK / PHISHING',
    description: 'Shortened links, raw IP URLs, sideloaded .apk droppers, or spoofed bank domains.',
    weightCap: 58,
  },
};

interface WeightedRule {
  pattern: RegExp;
  vector: VectorKey;
  weight: number;
  reason: string;
}

const RULES: WeightedRule[] = [
  // Digital Arrest & Impersonation
  { pattern: /\bdigital\s+arrest\b/gi, vector: 'digital_arrest', weight: 32, reason: 'Classic "Digital Arrest" coercion term (no legal basis in India).' },
  { pattern: /\bsupreme\s+court\b/gi, vector: 'digital_arrest', weight: 20, reason: 'Authority impersonation invoking the Supreme Court.' },
  { pattern: /\b(?:video\s+warrant|skype\s+interrogation|whatsapp\s+video\s+call\s+court|arrest\s+warrant|non[- ]bailable\s+warrant)\b/gi, vector: 'digital_arrest', weight: 28, reason: 'Fabricated judicial/video warrant threat.' },
  { pattern: /\b(?:cbi|enforcement\s+directorate|ed\s+officer|ncb|narcotics\s+control\s+bureau|narcotics|cyber\s+crime\s+branch|cyber\s+police|crime\s+branch|trai|rbi\s+officer|income\s+tax\s+department)\b/gi, vector: 'digital_arrest', weight: 18, reason: 'Law enforcement / regulator impersonation.' },
  { pattern: /\b(?:fedex|dhl|blue\s*dart|customs)\b[^.]{0,55}\b(?:parcel|package|drugs|mdma|passport|illegal|seized|contraband)\b/gi, vector: 'digital_arrest', weight: 30, reason: 'Fake courier/customs contraband parcel script.' },
  { pattern: /\b(?:mdma|narcotics|contraband|illegal\s+parcel|seized\s+parcel|money\s+laundering|fema\s+violation|hawala|terror\s+funding)\b/gi, vector: 'digital_arrest', weight: 24, reason: 'High-severity accusation used to induce panic.' },
  { pattern: /\b(?:aadhaar|aadhar|pan\s+card|sim\s+card)\b[^.]{0,45}\b(?:linked|money\s+laundering|blocked|suspended|deactivated|case|misused|illegal)\b/gi, vector: 'digital_arrest', weight: 22, reason: 'Identity-linked legal threat narrative.' },
  { pattern: /\b(?:do\s+not\s+disconnect|do\s+not\s+hang\s+up|stay\s+on\s+video|do\s+not\s+tell\s+anyone|keep\s+this\s+confidential|don'?t\s+inform\s+family)\b/gi, vector: 'digital_arrest', weight: 22, reason: 'Isolation tactic preventing victim verification.' },
  { pattern: /\b(?:mobile\s+number|sim)\s+(?:will\s+be\s+)?(?:blocked|disconnected)\s+in\s+\d+\s*(?:hours?|hrs?|minutes?|mins?)\b/gi, vector: 'digital_arrest', weight: 20, reason: 'Fake TRAI / telecom disconnection deadline.' },
  { pattern: /\b(?:fir\s+registered|fir\s+filed|police\s+case|legal\s+action|federal\s+agent)\b/gi, vector: 'digital_arrest', weight: 16, reason: 'Legal intimidation cue.' },

  // Hindi / Hinglish coercion
  { pattern: /\bturant\b/gi, vector: 'hinglish_coercion', weight: 14, reason: 'Hinglish urgency trigger ("immediately").' },
  { pattern: /\b(?:abhi\s+ke\s+abhi|jaldi|fauran)\b/gi, vector: 'hinglish_coercion', weight: 12, reason: 'Immediate compliance pressure in Hinglish.' },
  { pattern: /\b(?:giraftar|giraftari|arrest\s+ho\s+jayeg[aei]|jail\s+bhej)\b/gi, vector: 'hinglish_coercion', weight: 26, reason: 'Threat of arrest/imprisonment in Hinglish.' },
  { pattern: /\b(?:band\s+ho\s+jayega|block\s+ho\s+jayega|suspend\s+ho\s+jayega|freeze\s+ho\s+jayega|seize\s+ho\s+jayega)\b/gi, vector: 'hinglish_coercion', weight: 22, reason: 'Account/SIM suspension threat in Hinglish.' },
  { pattern: /\b(?:paisa\s+transfer|paise\s+transfer|paise\s+bhejo|amount\s+transfer|rupaye\s+bhejo)\b/gi, vector: 'hinglish_coercion', weight: 28, reason: 'Direct Hinglish money transfer demand.' },
  { pattern: /\b(?:otp\s+batao|otp\s+bhejo|otp\s+share\s+karo|pin\s+batao|cvv\s+batao|code\s+batao)\b/gi, vector: 'hinglish_coercion', weight: 32, reason: 'Direct Hinglish OTP/PIN/CVV extraction demand.' },
  { pattern: /\b(?:verify\s+karo|update\s+karo|click\s+karo|download\s+karo|install\s+karo|call\s+karo)\b/gi, vector: 'hinglish_coercion', weight: 15, reason: 'Imperative Hinglish action directive.' },
  { pattern: /\b(?:kisi\s+ko\s+mat\s+batana|call\s+cut\s+mat\s+karna|phone\s+mat\s+rakhna)\b/gi, vector: 'hinglish_coercion', weight: 24, reason: 'Hinglish isolation/secrecy command.' },
  { pattern: /\b(?:aapka\s+account|aapka\s+khata|aapka\s+sim|aapke\s+naam\s+se|police\s+case)\b/gi, vector: 'hinglish_coercion', weight: 14, reason: 'Personalized Hinglish threat framing.' },
  { pattern: /\b(?:kyc\s+update|kyc\s+expire|kyc\s+verify|pan\s+update|pan\s+link)\b/gi, vector: 'hinglish_coercion', weight: 20, reason: 'KYC/PAN panic lure.' },
  // Devanagari keywords for real Hindi transcripts
  { pattern: /(?:तुरंत|गिरफ्तार|गिरफ्तारी|बंद\s*हो\s*जाएगा|ओटीपी\s*बताओ|ओटीपी\s*भेजो|पैसा\s*ट्रांसफर|पैसे\s*भेजो|अकाउंट\s*फ्रीज|वेरिफाई\s*करो|पुलिस\s*केस|डिजिटल\s*अरेस्ट)/g, vector: 'hinglish_coercion', weight: 24, reason: 'Devanagari Hindi coercion/extraction phrase.' },

  // Financial / OTP / Urgency Extraction
  { pattern: /\b(?:safe\s+account|rbi\s+verification\s+account|escrow\s+account|security\s+deposit|verification\s+fund|clearance\s+fee|customs\s+duty\s+fee)\b/gi, vector: 'financial_otp', weight: 30, reason: 'Classic "safe account" / fake clearance transfer trap.' },
  { pattern: /\b(?:transfer\s+funds|wire\s+money|immediate\s+payment|urgent\s+transfer|neft|rtgs|imps)\b[^.]{0,40}\b(?:now|immediately|today|within|account|verify|clear|avoid)?\b/gi, vector: 'financial_otp', weight: 18, reason: 'Coercive funds-transfer cue.' },
  { pattern: /(?<!\bnever\s)(?<!\bnot\s)(?<!\bdon't\s)\b(?:share|tell|read|send|confirm|enter|provide)\s+(?:the\s+|your\s+|me\s+)?(?:6[- ]digit\s+|4[- ]digit\s+)?(?:otp|one[- ]time\s+password|cvv|upi\s+pin|mpin|atm\s+pin|verification\s+code|password)\b/gi, vector: 'financial_otp', weight: 32, reason: 'Direct credential / 2FA code harvesting request.' },
  { pattern: /\b(?:account\s+freeze|account\s+frozen|account\s+blocked|account\s+suspended|avoid\s+arrest|avoid\s+penalty)\b/gi, vector: 'financial_otp', weight: 20, reason: 'Urgent fear-based account lockout threat.' },
  { pattern: /\b(?:refund\s+claim|cashback|lottery|gift\s+card|processing\s+fee|unlock\s+your\s+account)\b/gi, vector: 'financial_otp', weight: 16, reason: 'Financial lure / prepaid instrument extraction.' },
  { pattern: /\b(?:within\s+(?:\d{1,2})\s*(?:mins?|minutes?|hrs?|hours?)|last\s+warning|final\s+notice|urgent\s+action)\b/gi, vector: 'financial_otp', weight: 15, reason: 'Artificial countdown / scarcity pressure.' },
  { pattern: /\b(?:rs\.?|inr|₹)\s*[\d,]{4,}\b/gi, vector: 'financial_otp', weight: 10, reason: 'Large monetary figure referenced in coercive context.' },
  { pattern: /\b(?:do\s+not\s+share\s+otp|never\s+share\s+(?:your\s+)?otp|do\s+not\s+forward)\b/gi, vector: 'financial_otp', weight: -18, reason: 'Protective security reminder typical of legitimate notifications.' },

  // Malicious APK / Phishing URL heuristics
  { pattern: /\bhttps?:\/\/(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:\/[^\s]*)?/gi, vector: 'phishing_apk', weight: 34, reason: 'Raw IP-address URL frequently used in phishing campaigns.' },
  { pattern: /\b(?:https?:\/\/)?(?:bit\.ly|tinyurl\.com|rb\.gy|t\.ly|is\.gd|cutt\.ly|shorturl\.at|goo\.gl)\/[^\s.,;)]+/gi, vector: 'phishing_apk', weight: 24, reason: 'URL shortener masking final destination.' },
  { pattern: /\b[^\s"'<>]+\.apk\b/gi, vector: 'phishing_apk', weight: 36, reason: 'Android sideload (.apk) reference — major banking trojan vector.' },
  { pattern: /\b(?:https?:\/\/)?[a-z0-9-]*(?:sbi|hdfc|icici|axis|kotak|pnb|canara|paytm|phonepe|kyc|parivahan|challan|e-challan|rbi|customs|cbi)[a-z0-9-]*\.(?:xyz|top|click|site|online|info|shop|icu|vip|buzz|support|live|in-verify|app|link|cc|tk|ml)\b[^\s.,;)]*/gi, vector: 'phishing_apk', weight: 34, reason: 'Lookalike bank/government domain on high-risk TLD.' },
  { pattern: /\b(?:update|verify|kyc|secure|login)[-_](?:sbi|hdfc|icici|axis|bank|upi|pan|aadhaar)\b/gi, vector: 'phishing_apk', weight: 22, reason: 'Deceptive bank-verification subdomain/slug pattern.' },
  { pattern: /\b(?:screen\s+share|anydesk|teamviewer|rustdesk|quicksupport)\b/gi, vector: 'phishing_apk', weight: 30, reason: 'Remote-access app installation request (classic bank takeover).' },
];

// Protective legitimate bank notification dampeners
const BENIGN_DAMPENERS: RegExp[] = [
  /\b(?:if\s+not\s+done\s+by\s+you,\s*call\s+1800|report\s+unauthorized\s+txn|never\s+share\s+(?:your\s+)?(?:otp|pin|cvv|password)|do\s+not\s+share\s+otp)\b/gi,
  /\b(?:available\s+balance|avl\s+bal|thank\s+you\s+for\s+banking|auto[- ]generated\s+alert|official\s+branch)\b/gi,
];

const HINGLISH_HINT = /\b(?:aapka|aapke|turant|giraftar|karo|batao|bhejo|jayega|nahi|paisa|paise|khata|abhi|jaldi|mat|kisi|ko|rakhna|karna)\b|[\u0900-\u097F]/gi;

export const SCAM_PRESETS: ScamPreset[] = [
  {
    id: 'digital-arrest-cbi',
    label: 'Digital Arrest Call',
    channel: 'WHATSAPP VIDEO CALL',
    language: 'EN',
    callerHint: '+91-98XX-CYBER-IMP',
    sample:
      'This is Inspector Sharma from Mumbai Cyber Crime Branch and CBI. Your Aadhaar card is linked to a Rs. 2,40,00,000 money laundering case and a non-bailable Supreme Court arrest warrant has been issued. You are now under Digital Arrest. Do not disconnect this Skype interrogation call and do not tell anyone in your family. To clear your name, transfer Rs. 4,50,000 immediately to the RBI verification safe account within 30 minutes.',
  },
  {
    id: 'hinglish-kyc-apk',
    label: 'Hinglish Bank KYC SMS',
    channel: 'SMS / WHATSAPP',
    language: 'HI-EN',
    callerHint: 'VM-SBIKYC-ALERT',
    sample:
      'ALERT: Aapka SBI account KYC expire ho gaya hai aur 2 ghante mein band ho jayega! Turant verify karo warna police case aur account freeze ho jayega. Niche diye link par click karo aur SBI_KYC_Update.apk install karo: http://sbi-kyc-verify.xyz/app ya bit.ly/3kyc-now aur apna OTP batao.',
  },
  {
    id: 'fake-customs-parcel',
    label: 'Fake Customs Parcel',
    channel: 'VOICE IVR → AGENT',
    language: 'EN',
    callerHint: '+44-20-7946-XXXX',
    sample:
      'Urgent notice from FedEx and India Customs: your international parcel shipped to Taiwan was seized containing illegal MDMA narcotics and 5 fake passports. A TRAI order says your mobile number will be blocked in 2 hours. Press 1 to speak to the Narcotics Control Bureau officer and pay a clearance fee of Rs. 85,000 to avoid arrest.',
  },
  {
    id: 'otp-hijack-hinglish',
    label: 'OTP Hijack Call',
    channel: 'GSM VOICE CALL',
    language: 'MIXED',
    callerHint: '+91-70XX-SPOOFED',
    sample:
      'Sir main HDFC fraud desk se bol raha hoon, aapke account se abhi ke abhi Rs. 49,999 debit hone wala hai. Jaldi call cut mat karna aur kisi ko mat batana. Refund claim karne ke liye AnyDesk download karo aur jo 6-digit OTP aaya hai woh turant OTP batao aur CVV batao warna paisa transfer ho jayega.',
  },
  {
    id: 'legit-bank-control',
    label: 'Legitimate Bank Alert',
    channel: 'VERIFIED DLT SMS',
    language: 'EN',
    callerHint: 'AD-HDFCBK',
    sample:
      'INR 1,249.00 debited from A/c XX4821 on 25-Dec via UPI to METRO TRANSIT. Available balance: INR 18,420.55. If not done by you, call 1800-202-6161 or visit your official branch. Security tip: Never share your OTP, UPI PIN, or CVV with anyone, including bank staff.',
  },
];

function detectLanguageHint(text: string): 'EN' | 'HI-EN' | 'MIXED' {
  const matches = text.match(HINGLISH_HINT);
  if (!matches || matches.length === 0) return 'EN';
  const words = text.trim().split(/\s+/).length || 1;
  const ratio = matches.length / words;
  return ratio > 0.16 ? 'HI-EN' : 'MIXED';
}

function verdictFromScore(score: number): RiskVerdict {
  if (score >= 78) return 'CRITICAL SCAM';
  if (score >= 52) return 'HIGH THREAT';
  if (score >= 25) return 'SUSPICIOUS';
  return 'BENIGN';
}

function recommendationFromVerdict(verdict: RiskVerdict): string {
  switch (verdict) {
    case 'CRITICAL SCAM':
      return 'Immediate threat detected. Disconnect the call/chat immediately, do NOT transfer funds or share OTPs, save this evidence log locally, and report to 1930 or cybercrime.gov.in.';
    case 'HIGH THREAT':
      return 'Multiple coercion or credential-harvesting vectors matched. Pause all actions, verify independently through the official institution website/app, and block the sender.';
    case 'SUSPICIOUS':
      return 'Warning indicators present. Never click shortened links, install APK files, or share authentication codes without out-of-band verification.';
    case 'BENIGN':
      return 'No significant coercion, Digital Arrest, OTP-extraction, or phishing patterns detected in local heuristic scan. Stay vigilant against unexpected requests.';
  }
}

export function analyzeThreatText(rawText: string): ThreatAnalysisResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  const text = rawText.trim();

  if (!text) {
    return {
      text: '',
      score: 0,
      verdict: 'BENIGN',
      matches: [],
      vectors: (Object.keys(VECTOR_META) as VectorKey[]).map((key) => ({
        key,
        label: VECTOR_META[key].label,
        shortLabel: VECTOR_META[key].shortLabel,
        score: 0,
        rawWeight: 0,
        hits: 0,
        matchedTerms: [],
      })),
      inferenceMs: 0.1,
      wordCount: 0,
      languageHint: 'EN',
      bytesUploaded: 0,
      recommendation: 'Enter or select a call transcript, SMS, or WhatsApp message to run local threat inspection.',
    };
  }

  const positiveMatches: ThreatMatch[] = [];
  let negativeAdjustment = 0;

  for (const rule of RULES) {
    rule.pattern.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = rule.pattern.exec(text)) !== null) {
      const phrase = m[0];
      if (!phrase) {
        rule.pattern.lastIndex += 1;
        continue;
      }
      if (rule.weight < 0) {
        negativeAdjustment += rule.weight;
      } else {
        positiveMatches.push({
          phrase,
          start: m.index,
          end: m.index + phrase.length,
          vector: rule.vector,
          weight: rule.weight,
          reason: rule.reason,
        });
      }
    }
  }

  // Deduplicate overlapping spans, keeping higher-weight match
  const sortedByStrength = [...positiveMatches].sort((a, b) => {
    if (b.weight !== a.weight) return b.weight - a.weight;
    return (b.end - b.start) - (a.end - a.start);
  });

  const accepted: ThreatMatch[] = [];
  for (const candidate of sortedByStrength) {
    const overlaps = accepted.some(
      (existing) => candidate.start < existing.end && candidate.end > existing.start
    );
    if (!overlaps) {
      accepted.push(candidate);
    }
  }
  accepted.sort((a, b) => a.start - b.start);

  // Filter out standalone currency amount matches when no real threat signal exists (avoids false positives on benign bank SMS)
  const hasNonAmountThreat = accepted.some((m) => !/^(?:rs\.?|inr|₹)\s*[\d,]+$/i.test(m.phrase));
  const filteredAccepted = hasNonAmountThreat
    ? accepted
    : accepted.filter((m) => !/^(?:rs\.?|inr|₹)\s*[\d,]+$/i.test(m.phrase));

  // Aggregate per-vector scores
  const vectorBuckets: Record<VectorKey, { rawWeight: number; hits: number; terms: Set<string> }> = {
    digital_arrest: { rawWeight: 0, hits: 0, terms: new Set() },
    hinglish_coercion: { rawWeight: 0, hits: 0, terms: new Set() },
    financial_otp: { rawWeight: 0, hits: 0, terms: new Set() },
    phishing_apk: { rawWeight: 0, hits: 0, terms: new Set() },
  };

  for (const match of filteredAccepted) {
    const bucket = vectorBuckets[match.vector];
    bucket.rawWeight += match.weight;
    bucket.hits += 1;
    bucket.terms.add(match.phrase.toLowerCase());
  }

  let dampenerBonus = 0;
  for (const d of BENIGN_DAMPENERS) {
    d.lastIndex = 0;
    if (d.test(text)) {
      dampenerBonus -= 10;
    }
  }

  const vectors: VectorBreakdown[] = (Object.keys(VECTOR_META) as VectorKey[]).map((key) => {
    const meta = VECTOR_META[key];
    const b = vectorBuckets[key];
    const normalized = Math.min(100, Math.round((b.rawWeight / meta.weightCap) * 100));
    return {
      key,
      label: meta.label,
      shortLabel: meta.shortLabel,
      score: normalized,
      rawWeight: b.rawWeight,
      hits: b.hits,
      matchedTerms: Array.from(b.terms).slice(0, 6),
    };
  });

  // Multi-vector synergy: scammers stacking Digital Arrest + OTP + Hinglish urgency get boosted
  const activeVectorCount = vectors.filter((v) => v.hits > 0).length;
  const totalRaw = vectors.reduce((acc, v) => acc + Math.min(v.rawWeight, VECTOR_META[v.key].weightCap), 0);
  const synergyBoost = activeVectorCount >= 3 ? 16 : activeVectorCount === 2 ? 8 : 0;

  const rawFinal = Math.round(totalRaw * 0.72 + synergyBoost + negativeAdjustment + dampenerBonus);
  const score = Math.max(0, Math.min(100, rawFinal));
  const verdict = verdictFromScore(score);

  const t1 = typeof performance !== 'undefined' ? performance.now() : 0;
  const inferenceMs = Math.max(0.18, Number((t1 - t0).toFixed(2)));

  return {
    text,
    score,
    verdict,
    matches: filteredAccepted,
    vectors,
    inferenceMs,
    wordCount: text.split(/\s+/).filter(Boolean).length,
    languageHint: detectLanguageHint(text),
    bytesUploaded: 0,
    recommendation: recommendationFromVerdict(verdict),
  };
}
