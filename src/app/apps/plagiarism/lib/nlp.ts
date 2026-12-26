import { CONFIG } from "./config";

/**
 * NLP module — sentence extraction, tokenisation, N-gram generation,
 * OpenAlex abstract decoding, indexed similarity algorithm, and bidirectional LCS word diff.
 */

const STOP_WORDS = new Set([
  "a", "an", "and", "or", "but", "the", "in", "on", "at",
  "to", "of", "is", "are", "was", "were", "it", "that",
  "this", "for", "with", "as", "by", "from", "which", "when",
  "where", "how", "why", "who", "whom", "whose", "what", "such",
  "there", "then", "we", "our", "us", "be", "been", "has", "have",
  "had", "do", "does", "did", "can", "could", "will", "would",
  "shall", "should", "may", "might", "must", "however", "thus",
  "therefore", "moreover", "furthermore", "also", "addition", "result",
]);

/** Splits text into sentences without breaking on decimals/abbreviations. */
export function extractSentences(text: string): string[] {
  return (
    text.match(
      /[^.!?\n]+(?:[.!?](?!['"']?\s|$)[^.!?]*)*[.!?]?['"']?(?=\s|$)/g
    ) ?? [text]
  )
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Tokenises a string into lowercase words, stripping punctuation. */
export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

/** Removes stop words from a token array. */
export function removeStopWords(tokens: string[]): string[] {
  return tokens.filter((w) => !STOP_WORDS.has(w));
}

/**
 * Generates overlapping N-gram phrase chunks from a sentence.
 * Preserves commas/dashes so exact-phrase queries work correctly.
 */
export function generateNGrams(
  text: string,
  size: number = CONFIG.searchChunkSize
): string[] {
  const tokens = text.trim().split(/\s+/).filter((w) => w.length > 0);
  if (tokens.length <= size) return [text.trim()];

  const ngrams: string[] = [];
  for (let i = 0; i < tokens.length; i += Math.max(1, size - 2)) {
    const chunk = tokens.slice(i, i + size).join(" ");
    if (chunk.replace(/[^\w\s]/g, "").split(" ").length >= 4) {
      ngrams.push(chunk);
    }
  }
  return ngrams;
}

/**
 * Reconstructs a human-readable abstract from OpenAlex's
 * `abstract_inverted_index` format.
 */
export function decodeOpenAlexAbstract(
  invertedIndex: Record<string, number[]>
): string {
  if (!invertedIndex || typeof invertedIndex !== "object") return "";
  const wordsArray: string[] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    positions.forEach((pos) => {
      wordsArray[pos] = word;
    });
  }
  return wordsArray.filter(Boolean).join(" ");
}

/**
 * Core similarity algorithm optimized with Map/Set lookups instead of O(N×M) array scans.
 * Returns a score between 0.0 and 1.0.
 */
export function calculateSimilarity(
  userSentence: string,
  sourceSnippet: string
): number {
  const userTokens = tokenize(userSentence);
  const snippetTokens = tokenize(sourceSnippet);

  if (userTokens.length === 0 || snippetTokens.length === 0) return 0;

  const userKeywords = removeStopWords(userTokens);
  const snippetKeywordSet = new Set(removeStopWords(snippetTokens));

  // Build inverted index Map<token, positions[]> on snippetTokens once
  const snippetPositions = new Map<string, number[]>();
  for (let j = 0; j < snippetTokens.length; j++) {
    const tok = snippetTokens[j];
    const arr = snippetPositions.get(tok);
    if (arr) arr.push(j);
    else snippetPositions.set(tok, [j]);
  }

  // 1. Longest consecutive sequence match via indexed start positions
  let maxSeq = 0;
  for (let i = 0; i < userTokens.length; i++) {
    const remainingUser = userTokens.length - i;
    if (remainingUser <= maxSeq) break;

    const starts = snippetPositions.get(userTokens[i]);
    if (!starts) continue;

    for (let s = 0; s < starts.length; s++) {
      const j = starts[s];
      let k = 1;
      while (
        i + k < userTokens.length &&
        j + k < snippetTokens.length &&
        userTokens[i + k] === snippetTokens[j + k]
      ) {
        k++;
      }
      if (k > maxSeq) maxSeq = k;
    }
  }

  // 2. Keyword overlap via O(1) Set lookup
  let matchCount = 0;
  for (let i = 0; i < userKeywords.length; i++) {
    if (snippetKeywordSet.has(userKeywords[i])) matchCount++;
  }
  const kwSim = userKeywords.length > 0 ? matchCount / userKeywords.length : 0;
  const seqRatio = maxSeq / userTokens.length;

  if (maxSeq < CONFIG.minSequenceLength) {
    if (
      kwSim >= CONFIG.highOverlapParaphraseThreshold &&
      userKeywords.length >= 3
    ) {
      return Math.min(kwSim * 0.8 + seqRatio * 0.2, 0.84);
    }
    return 0;
  }

  const seqBoost = maxSeq >= 6 ? 0.35 : 0;
  const ultraBoost = maxSeq >= 8 ? 0.4 : 0;
  return Math.min(seqRatio * 0.5 + kwSim * 0.2 + seqBoost + ultraBoost, 1.0);
}

/**
 * Strips HTML tags from a string (safe for browser and SSR contexts).
 */
export function stripHtml(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s{2,}/g, " ").trim();
}

/* ─── Bidirectional LCS Word Diff for ProofModal ──────────────────────────── */
export interface DiffToken {
  word: string;
  kind: "equal" | "unique";
}

export interface BidirectionalDiffResult {
  left: DiffToken[];
  right: DiffToken[];
  matchedWords: number;
  leftUniqueWords: number;
  rightUniqueWords: number;
  method: "lcs" | "set";
}

function normalizeDiffWord(w: string): string {
  return w.toLowerCase().replace(/[^\w]/g, "");
}

/**
 * Computes a bidirectional word-level LCS diff between user sentence and source snippet.
 * Falls back to fast Set matching if either side exceeds 180 words.
 */
export function computeWordLCSDiff(
  leftText: string,
  rightText: string
): BidirectionalDiffResult {
  const leftWords = leftText.trim().split(/\s+/).filter(Boolean);
  const rightWords = rightText.trim().split(/\s+/).filter(Boolean);

  if (leftWords.length === 0 || rightWords.length === 0) {
    return {
      left: leftWords.map((word) => ({ word, kind: "unique" as const })),
      right: rightWords.map((word) => ({ word, kind: "unique" as const })),
      matchedWords: 0,
      leftUniqueWords: leftWords.length,
      rightUniqueWords: rightWords.length,
      method: "set",
    };
  }

  const leftNorm = leftWords.map(normalizeDiffWord);
  const rightNorm = rightWords.map(normalizeDiffWord);

  // Guard DP table memory/CPU for very long excerpts
  if (leftWords.length > 180 || rightWords.length > 180) {
    const rightSet = new Set(rightNorm.filter((w) => w.length > 2));
    const leftSet = new Set(leftNorm.filter((w) => w.length > 2));
    const left: DiffToken[] = leftWords.map((word, i) => ({
      word,
      kind: leftNorm[i].length > 2 && rightSet.has(leftNorm[i]) ? "equal" : "unique",
    }));
    const right: DiffToken[] = rightWords.map((word, i) => ({
      word,
      kind: rightNorm[i].length > 2 && leftSet.has(rightNorm[i]) ? "equal" : "unique",
    }));
    const matchedWords = left.filter((t) => t.kind === "equal").length;
    return {
      left,
      right,
      matchedWords,
      leftUniqueWords: left.length - matchedWords,
      rightUniqueWords: right.filter((t) => t.kind === "unique").length,
      method: "set",
    };
  }

  const m = leftNorm.length;
  const n = rightNorm.length;
  // Compact Uint16Array DP matrix
  const cols = n + 1;
  const dp = new Uint16Array((m + 1) * cols);

  for (let i = 1; i <= m; i++) {
    const li = leftNorm[i - 1];
    for (let j = 1; j <= n; j++) {
      if (li && li === rightNorm[j - 1]) {
        dp[i * cols + j] = dp[(i - 1) * cols + (j - 1)] + 1;
      } else {
        const up = dp[(i - 1) * cols + j];
        const prev = dp[i * cols + (j - 1)];
        dp[i * cols + j] = up >= prev ? up : prev;
      }
    }
  }

  const leftMatched = new Uint8Array(m);
  const rightMatched = new Uint8Array(n);
  let i = m;
  let j = n;
  let matchedWords = 0;

  while (i > 0 && j > 0) {
    if (leftNorm[i - 1] && leftNorm[i - 1] === rightNorm[j - 1]) {
      leftMatched[i - 1] = 1;
      rightMatched[j - 1] = 1;
      matchedWords++;
      i--;
      j--;
    } else if (dp[(i - 1) * cols + j] >= dp[i * cols + (j - 1)]) {
      i--;
    } else {
      j--;
    }
  }

  const left: DiffToken[] = leftWords.map((word, idx) => ({
    word,
    kind: leftMatched[idx] ? "equal" : "unique",
  }));
  const right: DiffToken[] = rightWords.map((word, idx) => ({
    word,
    kind: rightMatched[idx] ? "equal" : "unique",
  }));

  return {
    left,
    right,
    matchedWords,
    leftUniqueWords: m - matchedWords,
    rightUniqueWords: n - matchedWords,
    method: "lcs",
  };
}
