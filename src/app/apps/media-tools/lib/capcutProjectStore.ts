"use client";

import type JSZip from "jszip";
import type {
  CapCutAudioTrack,
  CapCutGlobalFilter,
  CapCutOverlayItem,
  CapCutVisualClip,
  VideoTitleOverlay,
} from "./videoEngine";

const DB_NAME = "mediaforge_studio_db";
const DB_VERSION = 1;
const STORE_PROJECTS = "projects";
const STORE_MEDIA = "media";
export const ACTIVE_PROJECT_STORAGE_KEY = "mediaforge_active_project_id";

export interface SerializedBinAsset {
  id: string;
  name: string;
  kind: "video" | "image" | "audio";
  fileId: string;
  durationSec?: number;
}

export type SerializedVisualClip = Omit<CapCutVisualClip, "file"> & {
  fileId: string;
  fileName: string;
};

export type SerializedOverlayItem = Omit<CapCutOverlayItem, "file"> & {
  fileId?: string;
  fileName?: string;
};

export type SerializedAudioTrack = Omit<CapCutAudioTrack, "file"> & {
  fileId: string;
  fileName: string;
};

export interface SavedProjectSummary {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  aspectKey: string;
  bgColor: string;
  durationSec: number;
  clipCount: number;
  overlayCount: number;
  titleCount: number;
  audioCount: number;
  thumbnailDataUrl?: string;
}

export interface SavedProjectRecord extends SavedProjectSummary {
  overlayLayerCount: number;
  textLayerCount: number;
  audioLayerCount: number;
  globalFilter: CapCutGlobalFilter;
  clips: SerializedVisualClip[];
  overlays: SerializedOverlayItem[];
  audioTracks: SerializedAudioTrack[];
  titles: VideoTitleOverlay[];
  binAssets: SerializedBinAsset[];
}

interface StoredMediaRecord {
  id: string;
  projectId: string;
  name: string;
  type: string;
  lastModified: number;
  blob: Blob;
}

export interface SaveProjectPayload {
  id: string;
  name: string;
  createdAt?: number;
  aspectKey: string;
  bgColor: string;
  durationSec: number;
  thumbnailDataUrl?: string;
  overlayLayerCount: number;
  textLayerCount: number;
  audioLayerCount: number;
  globalFilter: CapCutGlobalFilter;
  clips: CapCutVisualClip[];
  overlays: CapCutOverlayItem[];
  audioTracks: CapCutAudioTrack[];
  titles: VideoTitleOverlay[];
  binAssets: Array<{
    id: string;
    name: string;
    kind: "video" | "image" | "audio";
    file: File;
    durationSec?: number;
  }>;
}

export interface HydratedProject {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
  aspectKey: string;
  bgColor: string;
  overlayLayerCount: number;
  textLayerCount: number;
  audioLayerCount: number;
  globalFilter: CapCutGlobalFilter;
  clips: CapCutVisualClip[];
  overlays: CapCutOverlayItem[];
  audioTracks: CapCutAudioTrack[];
  titles: VideoTitleOverlay[];
  binAssets: Array<{
    id: string;
    name: string;
    kind: "video" | "image" | "audio";
    file: File;
    durationSec?: number;
  }>;
}

function openStudioDb(): Promise<IDBDatabase> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return Promise.reject(new Error("IndexedDB is not available in this browser."));
  }
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        const projStore = db.createObjectStore(STORE_PROJECTS, { keyPath: "id" });
        projStore.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_MEDIA)) {
        const mediaStore = db.createObjectStore(STORE_MEDIA, { keyPath: "id" });
        mediaStore.createIndex("projectId", "projectId", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

function makeFileKey(file: File): string {
  return `${file.name}::${file.size}::${file.lastModified}::${file.type}`;
}

function dehydrateProject(
  payload: SaveProjectPayload,
  now: number
): {
  record: SavedProjectRecord;
  mediaList: StoredMediaRecord[];
} {
  const fileMap = new Map<string, { fileId: string; file: File }>();
  const registerFile = (file: File): string => {
    const key = makeFileKey(file);
    const existing = fileMap.get(key);
    if (existing) return existing.fileId;
    const fileId = `${payload.id}__m_${fileMap.size + 1}`;
    fileMap.set(key, { fileId, file });
    return fileId;
  };

  const clips: SerializedVisualClip[] = payload.clips.map((c) => {
    const { file, ...rest } = c;
    return {
      ...rest,
      fileId: registerFile(file),
      fileName: file.name,
    };
  });

  const overlays: SerializedOverlayItem[] = payload.overlays.map((o) => {
    const { file, ...rest } = o;
    return file
      ? {
          ...rest,
          fileId: registerFile(file),
          fileName: file.name,
        }
      : { ...rest };
  });

  const audioTracks: SerializedAudioTrack[] = payload.audioTracks.map((a) => {
    const { file, ...rest } = a;
    return {
      ...rest,
      fileId: registerFile(file),
      fileName: file.name,
    };
  });

  const binAssets: SerializedBinAsset[] = payload.binAssets.map((b) => ({
    id: b.id,
    name: b.name,
    kind: b.kind,
    durationSec: b.durationSec,
    fileId: registerFile(b.file),
  }));

  const mediaList: StoredMediaRecord[] = [];
  for (const { fileId, file } of fileMap.values()) {
    mediaList.push({
      id: fileId,
      projectId: payload.id,
      name: file.name,
      type: file.type || "application/octet-stream",
      lastModified: file.lastModified || now,
      blob: file,
    });
  }

  const record: SavedProjectRecord = {
    id: payload.id,
    name: payload.name.trim() || "Untitled Project",
    createdAt: payload.createdAt ?? now,
    updatedAt: now,
    aspectKey: payload.aspectKey,
    bgColor: payload.bgColor,
    durationSec: payload.durationSec,
    clipCount: clips.length,
    overlayCount: overlays.length,
    titleCount: payload.titles.length,
    audioCount: audioTracks.length,
    thumbnailDataUrl: payload.thumbnailDataUrl,
    overlayLayerCount: payload.overlayLayerCount,
    textLayerCount: payload.textLayerCount,
    audioLayerCount: payload.audioLayerCount,
    globalFilter: payload.globalFilter,
    clips,
    overlays,
    audioTracks,
    titles: payload.titles,
    binAssets,
  };

  return { record, mediaList };
}

function hydrateRecord(
  record: SavedProjectRecord,
  mediaMap: Map<string, StoredMediaRecord>
): HydratedProject {
  const restoreFile = (fileId: string, fallbackName: string): File => {
    const m = mediaMap.get(fileId);
    if (!m) {
      return new File([], fallbackName, { type: "application/octet-stream" });
    }
    return new File([m.blob], m.name || fallbackName, {
      type: m.type || "application/octet-stream",
      lastModified: m.lastModified || Date.now(),
    });
  };

  const clips: CapCutVisualClip[] = record.clips.map((c) => {
    const { fileId, fileName, ...rest } = c;
    return {
      ...rest,
      file: restoreFile(fileId, fileName || c.name),
    };
  });

  const overlays: CapCutOverlayItem[] = record.overlays.map((o) => {
    const { fileId, fileName, ...rest } = o;
    return fileId
      ? {
          ...rest,
          file: restoreFile(fileId, fileName || o.name),
        }
      : { ...rest };
  });

  const audioTracks: CapCutAudioTrack[] = record.audioTracks.map((a) => {
    const { fileId, fileName, ...rest } = a;
    return {
      ...rest,
      file: restoreFile(fileId, fileName || a.name),
    };
  });

  const binAssets = record.binAssets.map((b) => ({
    id: b.id,
    name: b.name,
    kind: b.kind,
    durationSec: b.durationSec,
    file: restoreFile(b.fileId, b.name),
  }));

  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    aspectKey: record.aspectKey,
    bgColor: record.bgColor,
    overlayLayerCount: Math.max(2, record.overlayLayerCount || 2),
    textLayerCount: Math.max(1, record.textLayerCount || 1),
    audioLayerCount: Math.max(2, record.audioLayerCount || 2),
    globalFilter: record.globalFilter,
    clips,
    overlays,
    audioTracks,
    titles: record.titles ?? [],
    binAssets,
  };
}

export async function listSavedProjects(): Promise<SavedProjectSummary[]> {
  try {
    const db = await openStudioDb();
    return await new Promise<SavedProjectSummary[]>((resolve, reject) => {
      const tx = db.transaction(STORE_PROJECTS, "readonly");
      const store = tx.objectStore(STORE_PROJECTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as SavedProjectRecord[]) ?? [];
        const summaries: SavedProjectSummary[] = list
          .map((p) => ({
            id: p.id,
            name: p.name,
            createdAt: p.createdAt,
            updatedAt: p.updatedAt,
            aspectKey: p.aspectKey,
            bgColor: p.bgColor,
            durationSec: p.durationSec,
            clipCount: p.clipCount,
            overlayCount: p.overlayCount,
            titleCount: p.titleCount,
            audioCount: p.audioCount,
            thumbnailDataUrl: p.thumbnailDataUrl,
          }))
          .sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(summaries);
      };
      req.onerror = () => reject(req.error);
      tx.oncomplete = () => db.close();
    });
  } catch {
    return [];
  }
}

export async function saveProjectToDb(
  payload: SaveProjectPayload
): Promise<SavedProjectSummary> {
  const db = await openStudioDb();
  const now = Date.now();
  const { record, mediaList } = dehydrateProject(payload, now);

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA], "readwrite");
    const projStore = tx.objectStore(STORE_PROJECTS);
    const mediaStore = tx.objectStore(STORE_MEDIA);

    const existingReq = projStore.get(payload.id);
    existingReq.onsuccess = () => {
      const prev = existingReq.result as SavedProjectRecord | undefined;
      if (prev && !payload.createdAt) {
        record.createdAt = prev.createdAt;
      }

      // Remove old media entries for this project before writing fresh deduplicated blobs
      const idx = mediaStore.index("projectId");
      const keysReq = idx.getAllKeys(payload.id);
      keysReq.onsuccess = () => {
        for (const key of keysReq.result ?? []) {
          mediaStore.delete(key);
        }
        for (const m of mediaList) {
          mediaStore.put(m);
        }
        projStore.put(record);
      };
    };

    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to save project."));
    };
  });

  return {
    id: record.id,
    name: record.name,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    aspectKey: record.aspectKey,
    bgColor: record.bgColor,
    durationSec: record.durationSec,
    clipCount: record.clipCount,
    overlayCount: record.overlayCount,
    titleCount: record.titleCount,
    audioCount: record.audioCount,
    thumbnailDataUrl: record.thumbnailDataUrl,
  };
}

export async function loadSavedProject(id: string): Promise<HydratedProject | null> {
  const db = await openStudioDb();
  return new Promise<HydratedProject | null>((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA], "readonly");
    const projStore = tx.objectStore(STORE_PROJECTS);
    const mediaStore = tx.objectStore(STORE_MEDIA);

    const projReq = projStore.get(id);
    const mediaReq = mediaStore.index("projectId").getAll(id);

    let record: SavedProjectRecord | undefined;
    let mediaRows: StoredMediaRecord[] = [];

    projReq.onsuccess = () => {
      record = projReq.result as SavedProjectRecord | undefined;
    };
    mediaReq.onsuccess = () => {
      mediaRows = (mediaReq.result as StoredMediaRecord[]) ?? [];
    };

    tx.oncomplete = () => {
      db.close();
      if (!record) {
        resolve(null);
        return;
      }
      const map = new Map<string, StoredMediaRecord>();
      for (const m of mediaRows) {
        map.set(m.id, m);
      }
      resolve(hydrateRecord(record, map));
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to load project."));
    };
  });
}

export async function deleteSavedProject(id: string): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA], "readwrite");
    const projStore = tx.objectStore(STORE_PROJECTS);
    const mediaStore = tx.objectStore(STORE_MEDIA);
    projStore.delete(id);
    const keysReq = mediaStore.index("projectId").getAllKeys(id);
    keysReq.onsuccess = () => {
      for (const k of keysReq.result ?? []) {
        mediaStore.delete(k);
      }
    };
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to delete project."));
    };
  });
}

export async function duplicateSavedProject(
  id: string,
  newId: string
): Promise<SavedProjectSummary | null> {
  const hydrated = await loadSavedProject(id);
  if (!hydrated) return null;
  const now = Date.now();
  return saveProjectToDb({
    ...hydrated,
    id: newId,
    name: `${hydrated.name} (Copy)`,
    createdAt: now,
    durationSec: hydrated.clips.reduce((s, c) => s + c.durationSec, 0),
  });
}

export async function exportProjectAsZip(payload: SaveProjectPayload): Promise<Blob> {
  const JSZip = (await import("jszip")).default;
  const now = Date.now();
  const { record, mediaList } = dehydrateProject(payload, now);
  const zip = new JSZip();
  zip.file("project.json", JSON.stringify(record, null, 2));
  const mediaMeta: Record<string, { name: string; type: string; lastModified: number }> = {};
  for (const m of mediaList) {
    mediaMeta[m.id] = {
      name: m.name,
      type: m.type,
      lastModified: m.lastModified,
    };
    zip.file(`media/${m.id}`, m.blob);
  }
  zip.file("media-manifest.json", JSON.stringify(mediaMeta, null, 2));
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}

export async function importProjectFromZip(
  file: File,
  newProjectId?: string
): Promise<HydratedProject> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(file);
  const projEntry = zip.file("project.json");
  if (!projEntry) {
    throw new Error("Invalid .mforge.zip bundle: missing project.json.");
  }
  const record = JSON.parse(await projEntry.async("text")) as SavedProjectRecord;
  const manifestEntry = zip.file("media-manifest.json");
  const manifest = manifestEntry
    ? (JSON.parse(await manifestEntry.async("text")) as Record<
        string,
        { name: string; type: string; lastModified: number }
      >)
    : {};

  const mediaMap = new Map<string, StoredMediaRecord>();
  const mediaFolder = zip.folder("media");
  if (mediaFolder) {
    const entries: Array<{ id: string; obj: JSZip.JSZipObject }> = [];
    mediaFolder.forEach((relPath, obj) => {
      if (!obj.dir) entries.push({ id: relPath, obj });
    });
    for (const { id, obj } of entries) {
      const blob = await obj.async("blob");
      const meta = manifest[id];
      mediaMap.set(id, {
        id,
        projectId: record.id,
        name: meta?.name ?? id,
        type: meta?.type ?? "application/octet-stream",
        lastModified: meta?.lastModified ?? Date.now(),
        blob,
      });
    }
  }

  const hydrated = hydrateRecord(record, mediaMap);
  if (newProjectId) {
    hydrated.id = newProjectId;
  }
  return hydrated;
}
