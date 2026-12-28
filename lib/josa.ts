/**
 * Korean particle helper — picks the right particle from the final sound of the word.
 *
 * Handles Hangul syllables (받침 유무), Arabic digits (read in Sino-Korean: 0 영, 1 일, 3 삼 …)
 * and Latin letters (read by their Korean name: L 엘, M 엠, N 엔, R 알 → 받침 있음).
 * Trailing quotes, brackets and punctuation are skipped, so `「캐논 SELPHY CP1500」` looks at `0`.
 * A number immediately followed by a unit letter reads the unit aloud (`2.4L` → 리터 → 를).
 */

export type JosaKind = 'eul-reul' | 'i-ga' | 'eun-neun' | 'gwa-wa';

/** [with 받침, without 받침] */
const PARTICLES: Record<JosaKind, readonly [string, string]> = {
  'eul-reul': ['을', '를'],
  'i-ga': ['이', '가'],
  'eun-neun': ['은', '는'],
  'gwa-wa': ['과', '와'],
};

// 0 영(ㅇ) 1 일(ㄹ) 2 이 3 삼(ㅁ) 4 사 5 오 6 육(ㄱ) 7 칠(ㄹ) 8 팔(ㄹ) 9 구
const DIGIT_BATCHIM: readonly boolean[] = [true, true, false, true, false, false, true, true, true, false];

// Korean letter names: L 엘, M 엠, N 엔, R 알 have 받침; the rest (에이, 비, 시, 에스, …) do not.
const LATIN_BATCHIM: Record<string, boolean> = {
  A: false, B: false, C: false, D: false, E: false, F: false, G: false, H: false,
  I: false, J: false, K: false, L: true, M: true, N: true, O: false, P: false,
  Q: false, R: true, S: false, T: false, U: false, V: false, W: false, X: false,
  Y: false, Z: false,
};

// Unit letters read aloud after a number (2.4L → 리터, 5kg → 킬로그램).
const UNIT_BATCHIM: Record<string, boolean> = {
  l: false, ml: false, m: false, cm: false, mm: false, g: true, kg: true,
};

const SYMBOL_BATCHIM: Record<string, boolean> = { '%': false, '°': false, '㎡': false, '㎥': false };

/** True when the word's final sound ends in 받침. Unknown/empty input → false (를/가/는/와). */
export function endsWithBatchim(word: string | null | undefined): boolean {
  const text = String(word ?? '').normalize('NFC').trim();
  for (let i = text.length - 1; i >= 0; i--) {
    const ch = text[i];
    const code = ch.codePointAt(0) ?? 0;
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    if (ch >= '0' && ch <= '9') return DIGIT_BATCHIM[ch.charCodeAt(0) - 48];
    if (ch in SYMBOL_BATCHIM) return SYMBOL_BATCHIM[ch];
    const upper = ch.toUpperCase();
    if (upper >= 'A' && upper <= 'Z') {
      let start = i;
      while (start > 0 && /[A-Za-z]/.test(text[start - 1])) start--;
      const prev = text[start - 1];
      if (prev && prev >= '0' && prev <= '9') {
        const unit = text.slice(start, i + 1).toLowerCase();
        if (unit in UNIT_BATCHIM) return UNIT_BATCHIM[unit];
      }
      return LATIN_BATCHIM[upper] ?? false;
    }
    // Quotes, brackets, punctuation and other symbols: look at the character before them.
  }
  return false;
}

/** Particle for the word, e.g. josaFor('캐논 SELPHY CP1500', 'eul-reul') → '을'. */
export function josaFor(word: string | null | undefined, kind: JosaKind): string {
  const [withBatchim, withoutBatchim] = PARTICLES[kind];
  return endsWithBatchim(word) ? withBatchim : withoutBatchim;
}

/** Word + particle, e.g. withJosa('캐논 SELPHY CP1500', 'eul-reul') → '캐논 SELPHY CP1500을'. */
export function withJosa(word: string | null | undefined, kind: JosaKind): string {
  return `${word ?? ''}${josaFor(word, kind)}`;
}

export function eulReulFor(word: string | null | undefined): '을' | '를' {
  return endsWithBatchim(word) ? '을' : '를';
}

export function igaFor(word: string | null | undefined): '이' | '가' {
  return endsWithBatchim(word) ? '이' : '가';
}

export function eunNeunFor(word: string | null | undefined): '은' | '는' {
  return endsWithBatchim(word) ? '은' : '는';
}

export function gwaWaFor(word: string | null | undefined): '과' | '와' {
  return endsWithBatchim(word) ? '과' : '와';
}

export function withEulReul(word: string | null | undefined): string {
  return withJosa(word, 'eul-reul');
}

export function withIga(word: string | null | undefined): string {
  return withJosa(word, 'i-ga');
}

export function withEunNeun(word: string | null | undefined): string {
  return withJosa(word, 'eun-neun');
}

export function withGwaWa(word: string | null | undefined): string {
  return withJosa(word, 'gwa-wa');
}
