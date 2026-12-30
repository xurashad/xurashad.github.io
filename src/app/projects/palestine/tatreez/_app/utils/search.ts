const ZERO_WIDTH_RE = /[\u200B-\u200F\u202A-\u202E\uFEFF]/g;
const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;
const PUNCTUATION_RE = /['’‘\-_/.,:;()«»"?!،؛؟[\]{}|\\]+/g;

/**
 * Normalize English and Arabic text for forgiving, diacritic-insensitive search.
 * Strips bidi/zero-width marks, Arabic tashkeel/tatweel, folds alef/taa marbuta/yaa/hamza variants,
 * and replaces punctuation with single spaces.
 */
export function normalizeSearchText(input: string): string {
  if (!input) return '';
  return input
    .replace(ZERO_WIDTH_RE, '')
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(PUNCTUATION_RE, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

export function tokenizeSearchQuery(query: string): string[] {
  const norm = normalizeSearchText(query);
  if (!norm) return [];
  return norm.split(' ').filter(Boolean);
}

export function matchesAllTokens(haystackNormalized: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  for (let i = 0; i < tokens.length; i += 1) {
    if (!haystackNormalized.includes(tokens[i])) return false;
  }
  return true;
}

export function matchesSearchQuery(rawText: string, query: string): boolean {
  const tokens = tokenizeSearchQuery(query);
  if (tokens.length === 0) return true;
  return matchesAllTokens(normalizeSearchText(rawText), tokens);
}
