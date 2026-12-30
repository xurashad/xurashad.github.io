import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ArchiveTaxonomy, CompactMatrix, DecodedMatrix, MotifMeta, SavedDesign } from '../types/tatreez';
import { decodeRleMatrix } from '../utils/rle';

const FAV_KEY = 'tiraz_favorites_v1';
const SAVED_KEY = 'tiraz_saved_designs_v1';

export function useArchiveData() {
  const [catalog, setCatalog] = useState<MotifMeta[]>([]);
  const [taxonomy, setTaxonomy] = useState<ArchiveTaxonomy | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const matricesRawRef = useRef<Record<string, CompactMatrix>>({});
  const decodedCacheRef = useRef<Map<string, DecodedMatrix>>(new Map());
  const catalogMapRef = useRef<Map<string, MotifMeta>>(new Map());

  const [rawFavorites, setRawFavorites] = useState<Set<string>>(() => {
    if (typeof window === 'undefined') return new Set();
    try {
      const raw = window.localStorage.getItem(FAV_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return new Set<string>(parsed.filter((v): v is string => typeof v === 'string'));
        }
      }
    } catch {
      // ignore
    }
    return new Set();
  });

  const [savedDesigns, setSavedDesigns] = useState<SavedDesign[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter(
            (d): d is SavedDesign =>
              Boolean(d) &&
              typeof d === 'object' &&
              typeof d.id === 'string' &&
              typeof d.rle === 'string' &&
              Array.isArray(d.palette) &&
              typeof d.rows === 'number' &&
              typeof d.cols === 'number',
          );
        }
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const [catRes, matRes, taxRes] = await Promise.all([
          fetch('/tatreez/data/catalog.json'),
          fetch('/tatreez/data/matrices.json'),
          fetch('/tatreez/data/taxonomy.json'),
        ]);
        if (!catRes.ok || !matRes.ok || !taxRes.ok) {
          throw new Error('Archive dataset not found. Verify public/tatreez/data assets.');
        }
        const [rawCatData, matData, taxData] = await Promise.all([
          catRes.json() as Promise<MotifMeta[]>,
          matRes.json() as Promise<Record<string, CompactMatrix>>,
          taxRes.json() as Promise<ArchiveTaxonomy>,
        ]);
        if (cancelled) return;
        const catData = rawCatData.map((m) => ({
          ...m,
          previewPath:
            m.previewPath && m.previewPath.startsWith('/archive-previews/')
              ? `/tatreez${m.previewPath}`
              : m.previewPath,
        }));
        matricesRawRef.current = matData;
        decodedCacheRef.current.clear();
        catalogMapRef.current = new Map(catData.map((m) => [m.id, m]));
        setCatalog(catData);
        setTaxonomy(taxData);
        setError(null);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load Tatreez archive');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  const retry = useCallback(() => {
    setError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  // Derive valid favorites once catalog loads so stale IDs never inflate counts
  const favorites = useMemo(() => {
    if (catalog.length === 0) return rawFavorites;
    const validIds = new Set(catalog.map((m) => m.id));
    const pruned = new Set<string>();
    for (const id of rawFavorites) {
      if (validIds.has(id)) pruned.add(id);
    }
    return pruned;
  }, [catalog, rawFavorites]);

  const getDecodedMatrix = useCallback((id: string): DecodedMatrix | null => {
    const cached = decodedCacheRef.current.get(id);
    if (cached) return cached;
    const raw = matricesRawRef.current[id];
    if (!raw) return null;
    const decoded = decodeRleMatrix(raw);
    decodedCacheRef.current.set(id, decoded);
    return decoded;
  }, []);

  const getMotifById = useCallback((id: string): MotifMeta | undefined => {
    return catalogMapRef.current.get(id);
  }, []);

  const toggleFavorite = useCallback(
    (id: string) => {
      setRawFavorites((prev) => {
        const base =
          catalogMapRef.current.size > 0
            ? [...prev].filter((fid) => catalogMapRef.current.has(fid))
            : [...prev];
        const next = new Set(base);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        try {
          localStorage.setItem(FAV_KEY, JSON.stringify([...next]));
        } catch {
          // ignore quota errors
        }
        return next;
      });
    },
    [],
  );

  const saveDesign = useCallback((design: SavedDesign) => {
    setSavedDesigns((prev) => {
      const filtered = prev.filter((d) => d.id !== design.id);
      const next = [design, ...filtered].slice(0, 60);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const deleteSavedDesign = useCallback((id: string) => {
    setSavedDesigns((prev) => {
      const next = prev.filter((d) => d.id !== id);
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  return {
    catalog,
    taxonomy,
    loading,
    error,
    retry,
    favorites,
    savedDesigns,
    getDecodedMatrix,
    getMotifById,
    toggleFavorite,
    saveDesign,
    deleteSavedDesign,
  };
}
