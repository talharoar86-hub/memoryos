export interface DecodeResult {
  text: string;
  encodingDetected: string;
  replacementCharacterCount: number;
  bom: boolean;
  parseWarnings: string[];
  qualityDegraded: boolean;
}

const REPLACEMENT = '\uFFFD';
const REPLACEMENT_HARD_LIMIT = 100;
const REPLACEMENT_RATIO = 0.002;

function countReplacement(text: string): number {
  let n = 0;
  for (const ch of text) {
    if (ch === REPLACEMENT) n += 1;
  }
  return n;
}

function countNuls(buffer: Buffer): number {
  let n = 0;
  for (const b of buffer) {
    if (b === 0) n += 1;
  }
  return n;
}

function swapUtf16Bytes(buffer: Buffer): Buffer {
  const out = Buffer.from(buffer);
  for (let i = 0; i + 1 < out.length; i += 2) {
    const tmp = out[i];
    out[i] = out[i + 1];
    out[i + 1] = tmp;
  }
  return out;
}

function qualityFlags(text: string, encodingDetected: string, extraWarnings: string[]): DecodeResult {
  const replacementCharacterCount = countReplacement(text);
  const parseWarnings = [...extraWarnings];
  if (replacementCharacterCount > 0) {
    parseWarnings.push(`replacement_characters=${replacementCharacterCount}`);
  }
  const ratio = text.length > 0 ? replacementCharacterCount / text.length : 0;
  const qualityDegraded =
    replacementCharacterCount >= REPLACEMENT_HARD_LIMIT ||
    (replacementCharacterCount >= 20 && ratio >= REPLACEMENT_RATIO);
  if (qualityDegraded) {
    parseWarnings.push('import_quality_degraded');
  }
  return {
    text,
    encodingDetected,
    replacementCharacterCount,
    bom: encodingDetected.includes('bom'),
    parseWarnings,
    qualityDegraded,
  };
}

/**
 * Decode a WhatsApp export buffer. Detects UTF-8 BOM, UTF-16 LE/BE,
 * and UTF-16 without BOM (NUL-heavy UTF-8 mis-decode). Does not invent text.
 */
export function decodeWhatsAppBuffer(buffer: Buffer): DecodeResult {
  if (!buffer || buffer.length === 0) {
    return {
      text: '',
      encodingDetected: 'empty',
      replacementCharacterCount: 0,
      bom: false,
      parseWarnings: ['empty_buffer'],
      qualityDegraded: false,
    };
  }

  if (buffer.length >= 3 && buffer[0] === 0xef && buffer[1] === 0xbb && buffer[2] === 0xbf) {
    return qualityFlags(buffer.subarray(3).toString('utf8'), 'utf-8-bom', []);
  }

  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return qualityFlags(buffer.subarray(2).toString('utf16le'), 'utf-16le-bom', []);
  }

  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = swapUtf16Bytes(buffer.subarray(2));
    return qualityFlags(swapped.toString('utf16le'), 'utf-16be-bom', []);
  }

  const nulRatio = countNuls(buffer) / buffer.length;
  if (nulRatio >= 0.1) {
    return qualityFlags(buffer.toString('utf16le'), 'utf-16le', ['detected_utf16_via_nul_ratio']);
  }

  const utf8 = buffer.toString('utf8');
  const replacements = countReplacement(utf8);
  if (replacements > 20 && nulRatio > 0.02) {
    return qualityFlags(buffer.toString('utf16le'), 'utf-16le', ['fallback_utf16_after_utf8_replacements']);
  }

  return qualityFlags(utf8, 'utf-8', []);
}

/** Strip WhatsApp / Unicode direction and BOM marks that break sender capture. */
export function stripWhatsAppControls(text: string): string {
  return text.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\uFEFF]/g, '');
}
