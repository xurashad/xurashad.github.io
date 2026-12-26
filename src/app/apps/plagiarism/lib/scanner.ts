import { CONFIG } from "./config";
import { extractSentences, generateNGrams, calculateSimilarity } from "./nlp";
import {
  searchWikipedia,
  searchAcademic,
  searchWeb,
  fetchFullWebpageText,
  SearchResult,
} from "./api";

export type MatchSourceType =
  | SearchResult["sourceType"]
  | "Local Reference";

export interface MatchSource {
  title: string;
  url: string;
  snippet: string;
  sourceType: MatchSourceType;
  similarity: number;
}

/** A flagged sentence with its matched sources. */
export interface MatchGroup {
  sentence: string;
  isExact: boolean;
  isParaphrased: boolean;
  sources: MatchSource[];
}

/** The complete scan report returned from performScan() or performLocalDiffScan(). */
export interface ScanReport {
  mode: "web" | "local";
  plagiarizedPercent: number;
  sentences: SentenceResult[];
  matches: MatchGroup[];
  scannedAt: string;
}

export interface SentenceResult {
  text: string;
  wordCount: number;
  isPlagiarized: boolean;
  isExact?: boolean;
  isParaphrased?: boolean;
  matchGroupIndex?: number;
}

/** Callback invoked after every processed batch. */
export type ProgressCallback = (percent: number, message: string) => void;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Single-sentence processor (with URL cache & concurrency-safe cap) ───────

async function processSentence(
  sentence: string,
  excludedDomains: string[],
  urlCache: Map<string, string>,
  signal: AbortSignal
): Promise<{
  wordCount: number;
  isPlagiarized: boolean;
  isExact?: boolean;
  isParaphrased?: boolean;
  sources?: MatchSource[];
}> {
  const words = sentence
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const wordCount = words.length;

  if (wordCount < CONFIG.minWordsPerSentence) {
    return { wordCount, isPlagiarized: false };
  }

  const chunks = generateNGrams(sentence, CONFIG.searchChunkSize);
  const primary = chunks[0];
  const secondary =
    chunks.length > 2
      ? chunks[Math.floor(chunks.length / 2)]
      : chunks.length > 1
      ? chunks[1]
      : null;

  const abortIfNeeded = () => {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  };

  const safeSearch = async <T>(fn: () => Promise<T>): Promise<T | never[]> => {
    try {
      return await fn();
    } catch (e) {
      if ((e as DOMException).name === "AbortError") throw e;
      return [];
    }
  };

  abortIfNeeded();
  const [wikiData, academicData, webData] = await Promise.all([
    safeSearch(() => searchWikipedia(primary, signal)),
    safeSearch(() => searchAcademic(primary, signal)),
    safeSearch(() => searchWeb(primary, true, signal)),
  ]);

  let allResults = [...wikiData, ...academicData, ...webData];

  // Secondary chunk fallback
  if (allResults.length === 0 && secondary) {
    abortIfNeeded();
    const [w2, a2, web2] = await Promise.all([
      safeSearch(() => searchWikipedia(secondary, signal)),
      safeSearch(() => searchAcademic(secondary, signal)),
      safeSearch(() => searchWeb(secondary, true, signal)),
    ]);
    allResults = [...w2, ...a2, ...web2];
  }

  // Unquoted fallback
  if (allResults.length === 0) {
    abortIfNeeded();
    const fallback = await safeSearch(() => searchWeb(primary, false, signal));
    allResults = [...fallback];
  }

  // Concurrency-safe deterministic selection: pick at most 2 unique non-Wikipedia URLs
  const fetchTargets: SearchResult[] = [];
  const seenUrls = new Set<string>();
  for (const res of allResults) {
    if (fetchTargets.length >= 2) break;
    if (
      res.sourceType !== "Wikipedia" &&
      res.url?.startsWith("http") &&
      !seenUrls.has(res.url)
    ) {
      seenUrls.add(res.url);
      fetchTargets.push(res);
    }
  }

  await Promise.all(
    fetchTargets.map(async (res) => {
      try {
        let fullText: string;
        if (urlCache.has(res.url)) {
          fullText = urlCache.get(res.url) ?? "";
        } else {
          fullText = await fetchFullWebpageText(res.url, signal);
          urlCache.set(res.url, fullText);
        }
        if (fullText && fullText.length > res.snippet.length) {
          res.snippet = fullText;
        }
      } catch (e) {
        if ((e as DOMException).name === "AbortError") throw e;
      }
    })
  );

  // Score each result against the full sentence (dedupe by URL)
  const matched: MatchSource[] = [];
  const matchedUrls = new Set<string>();
  let highestSim = 0;

  for (const res of allResults) {
    const excluded = excludedDomains.some((d) =>
      res.url.toLowerCase().includes(d)
    );
    if (excluded) continue;

    const sim = calculateSimilarity(sentence, res.snippet);
    if (sim > highestSim) highestSim = sim;

    if (sim >= CONFIG.partialMatchThreshold && !matchedUrls.has(res.url)) {
      matchedUrls.add(res.url);
      matched.push({ ...res, similarity: sim });
    }
  }

  if (matched.length === 0) {
    return { wordCount, isPlagiarized: false };
  }

  matched.sort((a, b) => b.similarity - a.similarity);
  const isExact = highestSim >= CONFIG.exactMatchThreshold;
  return {
    wordCount,
    isPlagiarized: true,
    isExact,
    isParaphrased: !isExact,
    sources: matched,
  };
}

// ─── Main web scan orchestrator ──────────────────────────────────────────────

export async function performScan(
  userText: string,
  excludeUrlsRaw: string,
  signal: AbortSignal,
  onProgress: ProgressCallback
): Promise<ScanReport> {
  const sentences = extractSentences(userText);
  const excludedDomains = excludeUrlsRaw
    .toLowerCase()
    .split(",")
    .map((d) => d.trim().replace(/^https?:\/\//, ""))
    .filter((d) => d.length > 0);

  // Per-scan URL fetch cache to prevent redundant proxy requests
  const urlCache = new Map<string, string>();
  const orderedResults: Awaited<ReturnType<typeof processSentence>>[] =
    new Array(sentences.length);

  for (let i = 0; i < sentences.length; i += CONFIG.maxConcurrentRequests) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");

    const batch = sentences.slice(i, i + CONFIG.maxConcurrentRequests);
    await Promise.all(
      batch.map(async (sentence, batchIdx) => {
        const idx = i + batchIdx;
        orderedResults[idx] = await processSentence(
          sentence,
          excludedDomains,
          urlCache,
          signal
        );
      })
    );

    const done = Math.min(i + batch.length, sentences.length);
    const pct = Math.round((done / sentences.length) * 100);
    onProgress(pct, `Scanned ${done} of ${sentences.length} sentences…`);

    if (done < sentences.length) {
      await sleep(CONFIG.delayBetweenBatchesMs);
    }
  }

  return compileReport(sentences, orderedResults, "web");
}

// ─── 100% Offline Local Text-vs-Text / Doc-vs-Doc Diff Mode ──────────────────

export function performLocalDiffScan(
  sourceText: string,
  referenceText: string
): ScanReport {
  const sourceSentences = extractSentences(sourceText);
  const refSentences = extractSentences(referenceText);

  const orderedResults: {
    wordCount: number;
    isPlagiarized: boolean;
    isExact?: boolean;
    isParaphrased?: boolean;
    sources?: MatchSource[];
  }[] = sourceSentences.map((sentence) => {
    const wordCount = sentence.trim().split(/\s+/).filter(Boolean).length;
    if (wordCount < CONFIG.minWordsPerSentence) {
      return { wordCount, isPlagiarized: false };
    }

    const candidates: MatchSource[] = [];
    for (let rIdx = 0; rIdx < refSentences.length; rIdx++) {
      const refSent = refSentences[rIdx];
      const sim = calculateSimilarity(sentence, refSent);
      if (sim >= CONFIG.partialMatchThreshold) {
        candidates.push({
          title: `Reference Sentence #${rIdx + 1}`,
          url: `#ref-sentence-${rIdx + 1}`,
          snippet: refSent,
          sourceType: "Local Reference",
          similarity: sim,
        });
      }
    }

    // Fallback: compare against full reference text if sentence boundaries differed
    if (candidates.length === 0) {
      const fullSim = calculateSimilarity(sentence, referenceText);
      if (fullSim >= CONFIG.partialMatchThreshold) {
        candidates.push({
          title: "Reference Document (Cross-Sentence Match)",
          url: "#ref-document",
          snippet: referenceText.slice(0, 1500),
          sourceType: "Local Reference",
          similarity: fullSim,
        });
      }
    }

    if (candidates.length === 0) {
      return { wordCount, isPlagiarized: false };
    }

    candidates.sort((a, b) => b.similarity - a.similarity);
    const highestSim = candidates[0].similarity;
    const isExact = highestSim >= CONFIG.exactMatchThreshold;

    return {
      wordCount,
      isPlagiarized: true,
      isExact,
      isParaphrased: !isExact,
      sources: candidates.slice(0, 5),
    };
  });

  return compileReport(sourceSentences, orderedResults, "local");
}

function compileReport(
  sentences: string[],
  orderedResults: {
    wordCount: number;
    isPlagiarized: boolean;
    isExact?: boolean;
    isParaphrased?: boolean;
    sources?: MatchSource[];
  }[],
  mode: "web" | "local"
): ScanReport {
  let totalWords = 0;
  let plagWords = 0;
  const sentenceResults: SentenceResult[] = [];
  const matches: MatchGroup[] = [];

  orderedResults.forEach((res, idx) => {
    if (!res) return;
    totalWords += res.wordCount;

    if (res.isPlagiarized && res.sources) {
      plagWords += res.wordCount;
      const matchGroupIndex = matches.length;
      matches.push({
        sentence: sentences[idx].trim(),
        isExact: !!res.isExact,
        isParaphrased: !!res.isParaphrased,
        sources: res.sources,
      });
      sentenceResults.push({
        text: sentences[idx],
        wordCount: res.wordCount,
        isPlagiarized: true,
        isExact: res.isExact,
        isParaphrased: res.isParaphrased,
        matchGroupIndex,
      });
    } else {
      sentenceResults.push({
        text: sentences[idx],
        wordCount: res.wordCount,
        isPlagiarized: false,
      });
    }
  });

  const plagiarizedPercent =
    totalWords > 0 ? Math.round((plagWords / totalWords) * 100) : 0;

  return {
    mode,
    plagiarizedPercent,
    sentences: sentenceResults,
    matches,
    scannedAt: new Date().toISOString(),
  };
}
