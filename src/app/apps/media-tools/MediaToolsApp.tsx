"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  Activity,
  AudioWaveform,
  Clapperboard,
  Clock,
  FileImage,
  Film,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Mic,
  Monitor,
  Palette,
  QrCode,
  Scissors,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  Upload,
  Video,
  Wand2,
  X,
} from "lucide-react";
import {
  DEFAULT_STUDIO_PREFS,
  loadStudioPrefs,
  resolveAccentHex,
  saveStudioPrefs,
  type StudioPreferences,
} from "./lib/studioPreferences";
import {
  StudioCommandPalette,
  StudioCustomizeDrawer,
  StudioMobileToolDrawer,
  StudioSessionMediaDrawer,
  StudioShortcutsModal,
  StudioToast,
  StudioToolRail,
  StudioTopBar,
} from "./components/StudioChrome";
import {
  deleteSavedProject,
  duplicateSavedProject,
  importProjectFromZip,
  listSavedProjects,
  saveProjectToDb,
  type SavedProjectSummary,
} from "./lib/capcutProjectStore";
import { CapCutProjectsModal } from "./components/capcut/CapCutProjectsModal";
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  detectMediaKind,
  getToolById,
  TOOL_REGISTRY,
  type ActiveToolId,
  type MediaKind,
  type ToolCategory,
  type ToolDefinition,
  type ToolId,
} from "./lib/types";
import { formatFileSize } from "./lib/mediaUtils";
function StudioPanelLoading({ label = "Loading studio module…" }: { label?: string }) {
  return (
    <div className="rounded-2xl border border-foreground/10 dark:border-white/10 bg-background/60 backdrop-blur-md p-6 sm:p-10 flex flex-col items-center justify-center gap-3 min-h-[280px]">
      <div className="w-8 h-8 rounded-full border-2 border-quantum/30 border-t-quantum animate-spin" />
      <p className="text-xs font-mono text-foreground/60">{label}</p>
    </div>
  );
}

const VideoTimelineEditor = dynamic(
  () => import("./components/VideoTimelineEditor").then((m) => m.VideoTimelineEditor),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading CapCut Video Studio…" /> }
);
const VideoRecordersStudio = dynamic(
  () => import("./components/VideoRecordersStudio").then((m) => m.VideoRecordersStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Recorder Studio…" /> }
);
const VideoCutTimingStudio = dynamic(
  () => import("./components/VideoCutTimingStudio").then((m) => m.VideoCutTimingStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Cut & Timing Studio…" /> }
);
const VideoGeometryStudio = dynamic(
  () => import("./components/VideoGeometryStudio").then((m) => m.VideoGeometryStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Video Geometry Studio…" /> }
);
const VideoAudioTextStudio = dynamic(
  () => import("./components/VideoAudioTextStudio").then((m) => m.VideoAudioTextStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Audio & Text Studio…" /> }
);
const VideoEffectsStudio = dynamic(
  () => import("./components/VideoEffectsStudio").then((m) => m.VideoEffectsStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Video Effects Studio…" /> }
);
const VideoCompositingStudio = dynamic(
  () => import("./components/VideoCompositingStudio").then((m) => m.VideoCompositingStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Compositing Studio…" /> }
);
const AudioRecorderTrimStudio = dynamic(
  () => import("./components/AudioRecorderTrimStudio").then((m) => m.AudioRecorderTrimStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Audio Trim Studio…" /> }
);
const AudioProcessingStudio = dynamic(
  () => import("./components/AudioProcessingStudio").then((m) => m.AudioProcessingStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Audio DSP Studio…" /> }
);
const AudioVisualSpeechStudio = dynamic(
  () => import("./components/AudioVisualSpeechStudio").then((m) => m.AudioVisualSpeechStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Visualizer & Speech Studio…" /> }
);
const ImageLayerEditor = dynamic(
  () => import("./components/ImageLayerEditor").then((m) => m.ImageLayerEditor),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Layer Image Editor…" /> }
);
const ImageTransformConvertStudio = dynamic(
  () => import("./components/ImageTransformConvertStudio").then((m) => m.ImageTransformConvertStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Image Transform Studio…" /> }
);
const ImageAiEffectsStudio = dynamic(
  () => import("./components/ImageAiEffectsStudio").then((m) => m.ImageAiEffectsStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Image Effects Studio…" /> }
);
const ImageCreativeStudio = dynamic(
  () => import("./components/ImageCreativeStudio").then((m) => m.ImageCreativeStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Image Creative Studio…" /> }
);
const GifStudio = dynamic(
  () => import("./components/GifStudio").then((m) => m.GifStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading GIF Studio…" /> }
);
const UtilityMediaStudio = dynamic(
  () => import("./components/UtilityMediaStudio").then((m) => m.UtilityMediaStudio),
  { ssr: false, loading: () => <StudioPanelLoading label="Loading Utility Studio…" /> }
);

const CATEGORY_ICON: Record<
  ToolCategory,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  video: Clapperboard,
  "video-effects": Wand2,
  audio: AudioWaveform,
  image: ImageIcon,
  "gif-utility": Sparkles,
};

function ToolIcon({
  tool,
  size = 18,
  className = "",
}: {
  tool: ToolDefinition;
  size?: number;
  className?: string;
}) {
  if (tool.id.includes("recorder")) {
    if (tool.id.includes("screen")) return <Monitor size={size} className={className} />;
    if (tool.id.includes("voice")) return <Mic size={size} className={className} />;
    return <Video size={size} className={className} />;
  }
  if (tool.id.includes("trim") || tool.id.includes("split") || tool.id.includes("crop")) {
    return <Scissors size={size} className={className} />;
  }
  if (tool.id.includes("layer")) return <Layers size={size} className={className} />;
  if (tool.id.includes("palette") || tool.id.includes("color") || tool.id.includes("lut")) {
    return <Palette size={size} className={className} />;
  }
  if (tool.id.includes("qr")) return <QrCode size={size} className={className} />;
  if (tool.id.includes("exif") || tool.id.includes("privacy") || tool.id.includes("inspector")) {
    return <ShieldCheck size={size} className={className} />;
  }
  if (tool.id.includes("eq") || tool.id.includes("speed") || tool.id.includes("volume")) {
    return <Sliders size={size} className={className} />;
  }
  if (tool.id.includes("spectrogram") || tool.id.includes("visualizer")) {
    return <Activity size={size} className={className} />;
  }
  if (tool.id.includes("gif")) return <Film size={size} className={className} />;
  if (tool.id.includes("pdf") || tool.id.includes("image")) {
    return <FileImage size={size} className={className} />;
  }
  const CatIcon = CATEGORY_ICON[tool.category];
  return <CatIcon size={size} className={className} />;
}

function ToolCard({
  tool,
  isFav,
  compactList = false,
  onToggleFav,
  onSelect,
}: {
  tool: ToolDefinition;
  isFav: boolean;
  compactList?: boolean;
  onToggleFav: (id: ActiveToolId) => void;
  onSelect: (id: ActiveToolId) => void;
}) {
  const meta = CATEGORY_META[tool.category];

  if (compactList) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onSelect(tool.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect(tool.id);
          }
        }}
        className={`glass-card px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer border border-foreground/10 dark:border-white/8 transition-all ${meta.cardHoverBorder} group`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center border shrink-0 ${meta.iconBg} ${meta.iconBorder}`}>
            <ToolIcon tool={tool} size={15} className={meta.iconText} />
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-xs text-foreground/90 truncate group-hover:text-quantum transition-colors">
              {tool.title}
            </h3>
            <p className="text-[11px] text-foreground/50 truncate">{tool.description}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFav(tool.id);
          }}
          aria-label={isFav ? `Unpin ${tool.title}` : `Favorite ${tool.title}`}
          className={`p-1 rounded-lg transition-colors cursor-pointer shrink-0 ${
            isFav ? "text-amber-400" : "text-foreground/30 hover:text-amber-400"
          }`}
        >
          <Star size={13} fill={isFav ? "currentColor" : "none"} />
        </button>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(tool.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(tool.id);
        }
      }}
      className={`glass-card p-4 sm:p-5 flex flex-col items-start text-left gap-3 cursor-pointer border border-foreground/10 dark:border-white/8 transition-all duration-200 hover:-translate-y-0.5 ${meta.cardHoverBorder} group relative`}
    >
      <div className="w-full flex items-start justify-between gap-2">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center border ${meta.iconBg} ${meta.iconBorder} group-hover:scale-105 transition-transform`}
        >
          <ToolIcon tool={tool} size={18} className={meta.iconText} />
        </div>
        <div className="flex items-center gap-1.5">
          {tool.badge && (
            <span
              className={`text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${meta.badgeCls}`}
            >
              {tool.badge}
            </span>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleFav(tool.id);
            }}
            aria-label={isFav ? `Unpin ${tool.title}` : `Favorite ${tool.title}`}
            className={`p-1 rounded-lg transition-colors cursor-pointer ${
              isFav
                ? "text-amber-400"
                : "text-foreground/30 hover:text-amber-400"
            }`}
          >
            <Star size={13} fill={isFav ? "currentColor" : "none"} />
          </button>
        </div>
      </div>

      <div>
        <h3 className="font-semibold text-sm text-foreground/90 mb-1 group-hover:text-quantum transition-colors">
          {tool.title}
        </h3>
        <p className="text-xs text-foreground/55 leading-relaxed line-clamp-2">
          {tool.description}
        </p>
      </div>
    </div>
  );
}

const FAV_KEY = "mediaforge_favorites_v1";
const RECENT_KEY = "mediaforge_recent_v1";
const MAX_MOUNTED_STUDIOS = 3;
const LIVE_STREAM_TOOLS: ReadonlySet<ActiveToolId> = new Set([
  "video-recorder",
  "screen-recorder",
  "voice-recorder",
]);

function touchMountedLru(prev: ActiveToolId[], id: ActiveToolId): ActiveToolId[] {
  const without = prev.filter((t) => t !== id);
  const next = [...without, id];
  return next.length > MAX_MOUNTED_STUDIOS
    ? next.slice(next.length - MAX_MOUNTED_STUDIOS)
    : next;
}

export function MediaToolsApp() {
  const [mode, setMode] = useState<ToolId>("select");
  const [activeCategory, setActiveCategory] = useState<"all" | ToolCategory>("all");
  const [search, setSearch] = useState("");
  const [mountedTools, setMountedTools] = useState<ActiveToolId[]>(["video-editor"]);
  const [handoffByTool, setHandoffByTool] = useState<
    Partial<Record<ActiveToolId, { file: File | null; files: File[]; aspect?: string }>>
  >({});
  const [sessionMedia, setSessionMedia] = useState<File[]>([]);
  const [sessionDrawerOpen, setSessionDrawerOpen] = useState(false);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [savedProjects, setSavedProjects] = useState<SavedProjectSummary[]>([]);
  const [pendingProjectId, setPendingProjectId] = useState<string | null>(null);
  const [newProjectNonce, setNewProjectNonce] = useState(0);
  const [quickDropFiles, setQuickDropFiles] = useState<File[]>([]);
  const quickDropFile = quickDropFiles[0] ?? null;
  const [favorites, setFavorites] = useState<ActiveToolId[]>([]);
  const [recentIds, setRecentIds] = useState<ActiveToolId[]>([]);
  const [prefs, setPrefs] = useState<StudioPreferences>(DEFAULT_STUDIO_PREFS);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quickDropInputRef = useRef<HTMLInputElement | null>(null);
  const toolWorkspaceRef = useRef<HTMLDivElement | null>(null);

  const registerSessionFiles = (incoming: File[]) => {
    if (!incoming.length) return;
    setSessionMedia((prev) => {
      const seen = new Set(prev.map((f) => `${f.name}::${f.size}::${f.lastModified}`));
      const next = [...prev];
      for (const f of incoming) {
        const key = `${f.name}::${f.size}::${f.lastModified}`;
        if (!seen.has(key)) {
          seen.add(key);
          next.unshift(f);
        }
      }
      return next.slice(0, 60);
    });
  };

  const refreshProjects = () => {
    void listSavedProjects().then((list) => setSavedProjects(list));
  };

  const showToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2600);
  };

  const updatePrefs = (patch: Partial<StudioPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveStudioPrefs(next);
      return next;
    });
  };

  // Hydrate URL ?tool=<id>, favorites, recents & studio preferences safely after mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const timer = window.setTimeout(() => {
      setPrefs(loadStudioPrefs());
      try {
        const rawFav = window.localStorage.getItem(FAV_KEY);
        if (rawFav) setFavorites(JSON.parse(rawFav) as ActiveToolId[]);
        const rawRec = window.localStorage.getItem(RECENT_KEY);
        if (rawRec) setRecentIds(JSON.parse(rawRec) as ActiveToolId[]);
      } catch {
        // ignore storage errors
      }
      const params = new URLSearchParams(window.location.search);
      const t = params.get("tool") as ToolId | null;
      if (t && TOOL_REGISTRY.some((item) => item.id === t)) {
        setMode(t);
        if (t !== "select" && !LIVE_STREAM_TOOLS.has(t)) {
          setMountedTools((prev) => touchMountedLru(prev, t));
        }
      }
      refreshProjects();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  // Pause inactive kept-mounted <video> and <audio> elements when switching tools
  useEffect(() => {
    const root = toolWorkspaceRef.current;
    if (!root) return;
    root.querySelectorAll<HTMLElement>("[data-tool-container]").forEach((container) => {
      const tid = container.dataset.toolContainer;
      if (tid && tid !== mode) {
        container.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => {
          if (!m.paused) m.pause();
        });
      }
    });
  }, [mode]);

  // Global shortcuts: Ctrl+K (palette), '/' (Hub search), '?' (shortcuts modal), 'Esc'
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((p) => !p);
        return;
      }
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "?" ) {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
      } else if (e.key === "/" && mode === "select") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode]);

  const toggleFav = (id: ActiveToolId) => {
    setFavorites((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [id, ...prev].slice(0, 12);
      try {
        window.localStorage.setItem(FAV_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const selectTool = (
    id: ToolId,
    file: File | null = null,
    files: File[] = [],
    aspect?: string
  ) => {
    if (file || files.length > 0) {
      const allIncoming = files.length > 0 ? files : file ? [file] : [];
      registerSessionFiles(allIncoming);
    }
    if (id !== "select") {
      if (!LIVE_STREAM_TOOLS.has(id)) {
        setMountedTools((prev) => touchMountedLru(prev, id));
      }
      if (file || files.length > 0 || aspect) {
        setHandoffByTool((prev) => ({
          ...prev,
          [id]: {
            file: file ?? files[0] ?? prev[id]?.file ?? null,
            files: files.length > 0 ? files : prev[id]?.files ?? [],
            aspect: aspect ?? prev[id]?.aspect,
          },
        }));
      }
      setRecentIds((prev) => {
        const next = [id, ...prev.filter((x) => x !== id)].slice(0, 6);
        try {
          window.localStorage.setItem(RECENT_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
    }
    setMode(id);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (id === "select") {
        url.searchParams.delete("tool");
      } else {
        url.searchParams.set("tool", id);
      }
      window.history.replaceState({}, "", url.toString());
    }
  };

  const back = () => selectTool("select", null, []);
  const unloadMountedTool = (tid: ActiveToolId) => {
    setMountedTools((prev) => prev.filter((id) => id !== tid));
    if (mode === tid) {
      back();
    }
    const label = getToolById(tid)?.shortTitle ?? tid;
    showToast(`Unloaded ${label} to free memory`);
  };
  const handleHandoff = (targetTool: ToolId, file: File) => {
    selectTool(targetTool, file, [file]);
  };
  const handleHandoffFiles = (targetTool: ToolId, files: File[]) => {
    selectTool(targetTool, files[0] ?? null, files);
  };

  const filteredTools = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = TOOL_REGISTRY.filter((t) => {
      const catMatch = activeCategory === "all" || t.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        CATEGORY_META[t.category].label.toLowerCase().includes(q) ||
        t.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
    if (prefs.hubSort === "az") {
      return [...list].sort((a, b) => a.title.localeCompare(b.title));
    }
    if (prefs.hubSort === "category") {
      return [...list].sort((a, b) => a.category.localeCompare(b.category));
    }
    return list;
  }, [activeCategory, search, prefs.hubSort]);

  const quickDropKind: MediaKind | null = quickDropFile
    ? detectMediaKind(quickDropFile)
    : null;

  const quickDropSuggestions = useMemo(() => {
    if (!quickDropKind) return [];
    return TOOL_REGISTRY.filter(
      (t) =>
        t.acceptsMedia.includes(quickDropKind) ||
        t.acceptsMedia.includes("any")
    ).slice(0, 8);
  }, [quickDropKind]);

  const activeTool =
    mode === "select" ? undefined : TOOL_REGISTRY.find((t) => t.id === mode);
  const activeMeta = activeTool ? CATEGORY_META[activeTool.category] : null;
  const isActiveFav = activeTool ? favorites.includes(activeTool.id) : false;
  const showGrouped = activeCategory === "all" && !search.trim() && prefs.hubSort === "featured";
  const gridColsCls =
    prefs.hubView === "list"
      ? "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5"
      : prefs.density === "compact"
      ? "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 2xl:grid-cols-6 gap-3"
      : "grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4";

  return (
    <div
      style={{ "--quantum": resolveAccentHex(prefs) } as React.CSSProperties}
      className="min-h-dvh w-full flex flex-col"
    >
      <StudioTopBar
        mode={mode}
        activeTool={activeTool}
        isFav={isActiveFav}
        showToolRail={prefs.showToolRail}
        onToggleToolRail={() => updatePrefs({ showToolRail: !prefs.showToolRail })}
        onOpenMobileTools={() => setMobileToolsOpen(true)}
        onBackToHub={back}
        onToggleFav={() => {
          if (activeTool) toggleFav(activeTool.id);
        }}
        onOpenPalette={() => setPaletteOpen(true)}
        onOpenCustomize={() => setCustomizeOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        sessionMediaCount={sessionMedia.length}
        onOpenSessionMedia={() => setSessionDrawerOpen(true)}
        savedProjectsCount={savedProjects.length}
        onOpenProjects={() => setProjectsModalOpen(true)}
      />

      {mode === "select" && (
        <div
          className={`flex-1 w-full px-4 sm:px-6 lg:px-8 pb-12 ${
            prefs.density === "compact"
              ? "py-4 space-y-5"
              : prefs.density === "spacious"
              ? "py-7 space-y-9"
              : "py-5 space-y-7"
          }`}
        >
        {/* Thematic Atmospheric Hero Banner using renamed media-tools.jfif */}
        <div className="relative rounded-3xl overflow-hidden border border-foreground/12 dark:border-white/12 shadow-2xl">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/apps_backgrounds/media-tools.jfif"
            alt="MediaForge Studio Thematic Backdrop"
            className="absolute inset-0 w-full h-full object-cover object-center scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#050817]/92 via-[#090d24]/82 to-[#0b1736]/75 backdrop-blur-[2px]" />

          <div className="relative z-10 p-6 sm:p-8 lg:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-3xl">
              <div className="inline-flex items-center gap-2 text-[11px] font-mono uppercase tracking-widest text-quantum px-3 py-1 rounded-full bg-quantum/12 border border-quantum/30">
                <Sparkles size={12} /> {TOOL_REGISTRY.length} Client-Side Multimedia Tools
              </div>
              <h1 className="text-3xl sm:text-5xl font-serif font-bold text-white">
                MediaForge <span className="text-quantum">Studio</span>
              </h1>
              <p className="text-sm text-white/75 leading-relaxed">
                Full-screen CapCut-style video creation studio, webcam &amp; screen+PiP recorders,
                20+ video effects &amp; 3D LUTs, audio EQ/8D/stem splitter, multi-layer image editor,
                smart background &amp; watermark eraser, GIF optimizer, and codec/EXIF inspector — 100% private.
              </p>
              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => selectTool("video-editor", null, [], "16:9")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-quantum text-black font-semibold text-xs hover:bg-quantum/90 shadow-lg shadow-quantum/25 transition-all cursor-pointer"
                >
                  <Film size={14} /> CapCut Studio (16:9)
                </button>
                <button
                  type="button"
                  onClick={() => selectTool("video-editor", null, [], "9:16")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 text-xs font-medium transition-all cursor-pointer"
                >
                  📱 Reels / TikTok (9:16)
                </button>
                <button
                  type="button"
                  onClick={() => selectTool("merge-videos")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 text-white border border-white/20 text-xs font-medium transition-all cursor-pointer"
                >
                  <Layers size={13} /> Merge Videos + Audio
                </button>
                <button
                  type="button"
                  onClick={() => selectTool("image-editor-layers")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-white border border-white/15 text-xs font-medium transition-all cursor-pointer"
                >
                  <Palette size={13} /> Layer Image Editor
                </button>
                <button
                  type="button"
                  onClick={() => selectTool("audio-equalizer")}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/18 text-white border border-white/15 text-xs font-medium transition-all cursor-pointer"
                >
                  <AudioWaveform size={13} /> Audio EQ &amp; Effects
                </button>
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-mono text-white/75">
                <span className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12">
                  31 Video Tools
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12">
                  20 Video Effects
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12">
                  21 Audio Tools
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12">
                  26 Image Tools
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-white/8 border border-white/12">
                  10 GIF &amp; Utilities
                </span>
              </div>
            </div>

            {/* Smart Quick-Drop Auto-Router */}
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const fs = Array.from(e.dataTransfer.files);
                if (fs.length) {
                  registerSessionFiles(fs);
                  setQuickDropFiles(fs);
                }
              }}
              onClick={() => quickDropInputRef.current?.click()}
              className="lg:w-80 shrink-0 rounded-2xl border-2 border-dashed border-quantum/45 bg-black/45 hover:bg-black/60 p-5 text-center cursor-pointer transition-all space-y-2"
            >
              <input
                ref={quickDropInputRef}
                type="file"
                multiple
                accept="video/*,audio/*,image/*,.gif,.pdf,.heic"
                className="hidden"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  if (fs.length) {
                    registerSessionFiles(fs);
                    setQuickDropFiles(fs);
                  }
                }}
              />
              <Upload size={24} className="mx-auto text-quantum" />
              <div className="text-xs font-semibold text-white">
                Smart Quick-Drop Router
              </div>
              <p className="text-[11px] text-white/65">
                Drop one or multiple videos, photos, audio tracks, GIFs, or PDFs to jump straight into matching studios.
              </p>
            </div>
          </div>
        </div>

        {/* Saved CapCut Studio Projects Strip (Local IndexedDB) */}
        {savedProjects.length > 0 && (
          <div className="rounded-2xl bg-background/85 dark:bg-[#0a0f22]/85 backdrop-blur-md p-4 border border-foreground/12 dark:border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <FolderOpen size={14} className="text-amber-400" />
                Saved CapCut Studio Projects ({savedProjects.length})
              </div>
              <button
                type="button"
                onClick={() => setProjectsModalOpen(true)}
                className="text-[11px] font-mono text-quantum hover:underline cursor-pointer"
              >
                Manage All Projects →
              </button>
            </div>
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {savedProjects.slice(0, 6).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPendingProjectId(p.id);
                    selectTool("video-editor");
                  }}
                  className="shrink-0 w-56 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.02] hover:border-quantum/45 p-2 flex items-center gap-2.5 text-left transition-colors cursor-pointer"
                >
                  <div className="w-12 h-9 rounded-md bg-black/50 overflow-hidden shrink-0 flex items-center justify-center border border-white/10">
                    {p.thumbnailDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.thumbnailDataUrl}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film size={13} className="text-white/40" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold truncate">{p.name}</div>
                    <div className="text-[10px] font-mono text-foreground/50 truncate">
                      {p.aspectKey} · {p.clipCount}V {p.overlayCount}O {p.audioCount}A
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick-Drop File Suggestions Bar */}
        {quickDropFile && (
          <div className="glass-card p-4 border border-quantum/40 bg-quantum/[0.06] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs">
                <span className="font-mono text-quantum uppercase mr-2">
                  [{quickDropFiles.length > 1 ? `${quickDropFiles.length} FILES` : quickDropKind}]
                </span>
                <strong className="text-foreground/90">
                  {quickDropFiles.length > 1
                    ? `${quickDropFile.name} + ${quickDropFiles.length - 1} more`
                    : quickDropFile.name}
                </strong>{" "}
                <span className="text-foreground/55">
                  ({formatFileSize(quickDropFiles.reduce((acc, f) => acc + f.size, 0))})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setQuickDropFiles([])}
                className="text-foreground/50 hover:text-foreground cursor-pointer"
              >
                <X size={14} />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(quickDropKind === "video" ||
                quickDropKind === "audio" ||
                quickDropKind === "image" ||
                quickDropFiles.length > 1) && (
                <button
                  type="button"
                  onClick={() => selectTool("video-editor", quickDropFile, quickDropFiles)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-quantum text-black hover:bg-quantum/90 transition-colors cursor-pointer"
                >
                  Open {quickDropFiles.length > 1 ? `All ${quickDropFiles.length} Files ` : ""}in CapCut Studio →
                </button>
              )}
              {quickDropFiles.filter((f) => detectMediaKind(f) === "video").length >= 2 && (
                <button
                  type="button"
                  onClick={() => selectTool("merge-videos", quickDropFile, quickDropFiles)}
                  className="text-xs font-semibold px-3 py-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 transition-colors cursor-pointer"
                >
                  Merge {quickDropFiles.filter((f) => detectMediaKind(f) === "video").length} Videos →
                </button>
              )}
              {quickDropSuggestions
                .filter((t) => t.id !== "video-editor")
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => selectTool(t.id, quickDropFile, quickDropFiles)}
                    className="text-xs font-medium px-3 py-1.5 rounded-xl border border-quantum/35 bg-background/80 hover:bg-quantum/15 hover:text-quantum transition-colors cursor-pointer"
                  >
                    Open in {t.shortTitle} →
                  </button>
                ))}
            </div>
          </div>
        )}

        {/* Search, Favorites & Category Filters */}
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-1 max-w-lg">
              <Search
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search all ${TOOL_REGISTRY.length} tools (e.g. timeline, LUT, 8D, cutout, GIF, EXIF)… (Press /)`}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl glass border border-foreground/12 dark:border-white/10 bg-transparent text-sm text-foreground/90 placeholder:text-foreground/40 focus:outline-none focus:border-quantum/50 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/45 hover:text-foreground cursor-pointer"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-foreground/55">
              <Sparkles size={13} className="text-quantum" />
              <span>
                {filteredTools.length} of {TOOL_REGISTRY.length} tools
              </span>
              <select
                value={prefs.hubSort}
                onChange={(e) =>
                  updatePrefs({ hubSort: e.target.value as StudioPreferences["hubSort"] })
                }
                aria-label="Sort tools"
                className="px-2.5 py-1 rounded-lg border border-foreground/12 bg-background text-xs text-foreground/80 cursor-pointer"
              >
                <option value="featured">Sort: Featured</option>
                <option value="az">Sort: A–Z</option>
                <option value="category">Sort: Category</option>
              </select>
              <div className="inline-flex rounded-lg border border-foreground/12 overflow-hidden">
                <button
                  type="button"
                  onClick={() => updatePrefs({ hubView: "grid" })}
                  className={`p-1.5 cursor-pointer ${
                    prefs.hubView === "grid" ? "bg-quantum/18 text-quantum" : "text-foreground/55"
                  }`}
                  title="Grid view"
                >
                  <LayoutGrid size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => updatePrefs({ hubView: "list" })}
                  className={`p-1.5 cursor-pointer ${
                    prefs.hubView === "list" ? "bg-quantum/18 text-quantum" : "text-foreground/55"
                  }`}
                  title="Compact list view"
                >
                  <List size={13} />
                </button>
              </div>
            </div>
          </div>

          {/* Favorites & Recent Chips */}
          {(favorites.length > 0 || recentIds.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {favorites.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-amber-500 inline-flex items-center gap-1">
                    <Star size={11} fill="currentColor" /> Pinned:
                  </span>
                  {favorites.map((id) => {
                    const def = getToolById(id);
                    if (!def) return null;
                    return (
                      <button
                        key={`fav-${id}`}
                        type="button"
                        onClick={() => selectTool(id)}
                        className="px-2.5 py-1 rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 cursor-pointer"
                      >
                        {def.shortTitle}
                      </button>
                    );
                  })}
                </div>
              )}
              {recentIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-foreground/50 inline-flex items-center gap-1">
                    <Clock size={11} /> Recent:
                  </span>
                  {recentIds.map((id) => {
                    const def = getToolById(id);
                    if (!def) return null;
                    return (
                      <button
                        key={`rec-${id}`}
                        type="button"
                        onClick={() => selectTool(id)}
                        className="px-2.5 py-1 rounded-lg border border-foreground/12 hover:border-quantum/45 text-foreground/75 hover:text-quantum cursor-pointer"
                      >
                        {def.shortTitle}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Category Filter Tabs */}
          <div className="flex overflow-x-auto no-scrollbar sm:flex-wrap gap-2 pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 text-xs font-mono px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                activeCategory === "all"
                  ? "bg-quantum/15 text-quantum border-quantum/40 shadow-[0_0_16px_rgba(0,195,245,0.16)]"
                  : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
              }`}
            >
              All Tools ({TOOL_REGISTRY.length})
            </button>
            {CATEGORY_ORDER.map((catId) => {
              const meta = CATEGORY_META[catId];
              const count = TOOL_REGISTRY.filter((t) => t.category === catId).length;
              const isActive = activeCategory === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => setActiveCategory(catId)}
                  className={`shrink-0 text-xs font-mono px-3 py-1.5 rounded-xl border transition-all cursor-pointer ${
                    isActive
                      ? meta.activeTabCls
                      : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:text-foreground"
                  }`}
                >
                  {meta.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Sections or Filtered Grid */}
        {showGrouped ? (
          <div className="space-y-10">
            {CATEGORY_ORDER.map((catId) => {
              const meta = CATEGORY_META[catId];
              const tools = TOOL_REGISTRY.filter((t) => t.category === catId);
              return (
                <section key={catId} className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 border-b border-foreground/10 dark:border-white/10 pb-2.5">
                    <div className="flex items-center gap-2.5">
                      <h2 className={`text-lg font-serif font-bold ${meta.iconText}`}>
                        {meta.label}
                      </h2>
                      <span className="text-[11px] font-mono text-foreground/45">
                        ({tools.length})
                      </span>
                    </div>
                    <p className="text-xs text-foreground/50">{meta.tagline}</p>
                  </div>
                  <div className={gridColsCls}>
                    {tools.map((tool) => (
                      <ToolCard
                        key={tool.id}
                        tool={tool}
                        compactList={prefs.hubView === "list"}
                        isFav={favorites.includes(tool.id)}
                        onToggleFav={toggleFav}
                        onSelect={(id) => selectTool(id)}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : filteredTools.length > 0 ? (
          <div className={gridColsCls}>
            {filteredTools.map((tool) => (
              <ToolCard
                key={tool.id}
                tool={tool}
                compactList={prefs.hubView === "list"}
                isFav={favorites.includes(tool.id)}
                onToggleFav={toggleFav}
                onSelect={(id) => selectTool(id)}
              />
            ))}
          </div>
        ) : (
          <div className="glass-card p-10 text-center space-y-3">
            <p className="text-sm font-medium text-foreground/75">
              No tools matched &ldquo;{search}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setActiveCategory("all");
              }}
              className="text-xs font-mono text-quantum hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        )}
        <p className="pt-4 text-center text-xs font-mono text-foreground/35">
          Powered by Web Audio API · HTML5 Canvas 2D · MediaRecorder · FFmpeg.wasm · gifenc · omggif · @cantoo/pdf-lib · PDF.js · QRCode — 100% private in-browser.
        </p>
        </div>
      )}

      {/* Persistent Multi-Tool Workspace (keeps visited editing tools & loaded media intact across tool switches) */}
      <div
        className={
          mode === "select"
            ? "hidden"
            : "flex-1 w-full flex min-h-[calc(100dvh-3rem)]"
        }
      >
        {prefs.showToolRail && activeTool && (
          <StudioToolRail
            activeId={activeTool.id}
            favorites={favorites}
            recentIds={recentIds}
            onSelectTool={(id) => selectTool(id)}
            onBackToHub={back}
          />
        )}

        <div ref={toolWorkspaceRef} className="flex-1 min-w-0 px-3 sm:px-5 py-3 space-y-3">
          {mode !== "video-editor" && activeTool && activeMeta && (
            <div className="rounded-2xl bg-background/85 dark:bg-[#0a0f22]/85 backdrop-blur-md px-4 py-2.5 border border-foreground/10 dark:border-white/8 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-foreground/70">
                <strong className={activeMeta.iconText}>{activeTool.title}</strong> — {activeTool.description}
              </p>
              <span className="text-[10px] font-mono text-olive-500">
                100% Client-Side · Zero Uploads
              </span>
            </div>
          )}

          {mountedTools.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar text-[10px] font-mono text-foreground/55">
              <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-foreground/[0.04] border border-foreground/10">
                Active: {mountedTools.length}/{MAX_MOUNTED_STUDIOS}
              </span>
              {mountedTools.map((tid) => {
                const def = getToolById(tid);
                if (!def) return null;
                const isCur = tid === mode;
                return (
                  <div
                    key={`tab-${tid}`}
                    className={`shrink-0 inline-flex items-center rounded-lg border transition-colors ${
                      isCur
                        ? "border-quantum/45 bg-quantum/12 text-quantum"
                        : "border-foreground/10 bg-foreground/[0.03] text-foreground/65 hover:text-foreground"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => selectTool(tid)}
                      className="px-2 py-1 truncate max-w-[140px] cursor-pointer"
                      title={`Switch to ${def.title}`}
                    >
                      {def.shortTitle}
                    </button>
                    {!isCur && (
                      <button
                        type="button"
                        onClick={() => unloadMountedTool(tid)}
                        aria-label={`Close ${def.shortTitle}`}
                        title={`Unload ${def.shortTitle} to free memory`}
                        className="pr-1.5 pl-0.5 py-1 hover:text-crimson cursor-pointer"
                      >
                        <X size={10} />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Kept-Mounted Editing Studios (hidden cleanly when inactive; state preserved!) */}
          {mountedTools.map((tid) => {
            const h = handoffByTool[tid];
            const tFile = h?.file ?? null;
            const tFiles = h?.files ?? [];
            const visibleCls = mode === tid ? "block" : "hidden";

            return (
              <div key={tid} data-tool-container={tid} className={visibleCls}>
                {tid === "video-editor" && (
                  <VideoTimelineEditor
                    toolId={tid}
                    isActive={mode === "video-editor"}
                    onBack={back}
                    initialFile={tFile}
                    initialFiles={tFiles}
                    onHandoff={handleHandoff}
                    onHandoffFiles={handleHandoffFiles}
                    onRegisterSessionFiles={registerSessionFiles}
                    onOpenProjects={() => setProjectsModalOpen(true)}
                    loadProjectId={pendingProjectId}
                    onProjectLoaded={() => setPendingProjectId(null)}
                    onProjectsChanged={refreshProjects}
                    newProjectNonce={newProjectNonce}
                    studioPrefs={prefs}
                    onUpdateStudioPrefs={updatePrefs}
                    onNotify={showToast}
                    initialAspect={h?.aspect}
                  />
                )}
                {(tid === "trim-video" ||
                  tid === "split-video" ||
                  tid === "merge-videos" ||
                  tid === "loop-video" ||
                  tid === "reverse-video" ||
                  tid === "boomerang-maker" ||
                  tid === "video-speed" ||
                  tid === "freeze-frame") && (
                  <VideoCutTimingStudio
                    toolId={tid}
                    onBack={back}
                    initialFile={tFile}
                    initialFiles={tFiles}
                    onHandoff={handleHandoff}
                    onHandoffFiles={handleHandoffFiles}
                  />
                )}
                {(tid === "crop-video" ||
                  tid === "resize-video" ||
                  tid === "rotate-video" ||
                  tid === "flip-video" ||
                  tid === "stabilize-video" ||
                  tid === "compress-video" ||
                  tid === "convert-video" ||
                  tid === "video-safe-zones") && (
                  <VideoGeometryStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "video-volume" ||
                  tid === "mute-video" ||
                  tid === "add-audio-video" ||
                  tid === "extract-audio" ||
                  tid === "extract-frames" ||
                  tid === "video-logo-overlay" ||
                  tid === "video-text-titles" ||
                  tid === "video-subtitles" ||
                  tid === "video-remove-watermark" ||
                  tid === "video-tts" ||
                  tid === "video-thumbnail") && (
                  <VideoAudioTextStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "video-color-grading" ||
                  tid === "video-luts" ||
                  tid === "video-color-adjust" ||
                  tid === "video-bw-duotone" ||
                  tid === "video-blur" ||
                  tid === "video-privacy-blur" ||
                  tid === "video-vignette-grain" ||
                  tid === "video-vhs-crt" ||
                  tid === "video-glitch-rgb" ||
                  tid === "video-sharpen-denoise" ||
                  tid === "video-fade" ||
                  tid === "video-motion-effects" ||
                  tid === "video-kaleidoscope" ||
                  tid === "video-light-leaks" ||
                  tid === "video-stickers-progress" ||
                  tid === "video-borders-frames") && (
                  <VideoEffectsStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "video-chroma-key" ||
                  tid === "video-pip" ||
                  tid === "video-split-screen" ||
                  tid === "video-transitions") && (
                  <VideoCompositingStudio
                    toolId={tid}
                    onBack={back}
                    initialFile={tFile}
                    initialFiles={tFiles}
                    onHandoff={handleHandoff}
                    onHandoffFiles={handleHandoffFiles}
                  />
                )}
                {(tid === "trim-audio" ||
                  tid === "split-audio" ||
                  tid === "merge-audio" ||
                  tid === "reverse-audio" ||
                  tid === "audio-fade" ||
                  tid === "audio-remove-silence" ||
                  tid === "ringtone-maker") && (
                  <AudioRecorderTrimStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "audio-volume" ||
                  tid === "audio-normalize" ||
                  tid === "audio-speed" ||
                  tid === "audio-pitch" ||
                  tid === "audio-equalizer" ||
                  tid === "audio-effects" ||
                  tid === "audio-noise-reducer" ||
                  tid === "vocal-remover" ||
                  tid === "compress-audio" ||
                  tid === "convert-audio" ||
                  tid === "audio-spectrogram") && (
                  <AudioProcessingStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "audio-visualizer" || tid === "speech-to-text") && (
                  <AudioVisualSpeechStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {tid === "image-editor-layers" && (
                  <ImageLayerEditor toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "crop-image" ||
                  tid === "resize-image" ||
                  tid === "compress-image" ||
                  tid === "rotate-image" ||
                  tid === "flip-image" ||
                  tid === "convert-image" ||
                  tid === "image-pdf-bridge" ||
                  tid === "batch-image-studio" ||
                  tid === "favicon-icon-pack") && (
                  <ImageTransformConvertStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "remove-background" ||
                  tid === "upscale-image" ||
                  tid === "image-filters-curves" ||
                  tid === "image-visual-effects" ||
                  tid === "image-magic-eraser" ||
                  tid === "image-bw-color-replace" ||
                  tid === "color-blindness-sim") && (
                  <ImageAiEffectsStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "image-censor-blur" ||
                  tid === "image-annotate" ||
                  tid === "image-text-templates" ||
                  tid === "image-watermark" ||
                  tid === "image-collage-grid" ||
                  tid === "image-mockups-frames" ||
                  tid === "image-color-palette" ||
                  tid === "meme-generator" ||
                  tid === "image-exif-stripper") && (
                  <ImageCreativeStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "video-to-gif" ||
                  tid === "gif-maker" ||
                  tid === "gif-optimize" ||
                  tid === "gif-speed-reverse" ||
                  tid === "gif-text-filters" ||
                  tid === "gif-split-frames" ||
                  tid === "sprite-sheet-studio") && (
                  <GifStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
                {(tid === "media-inspector" ||
                  tid === "qr-gradient-studio" ||
                  tid === "batch-renamer-converter" ||
                  tid === "media-compare-base64") && (
                  <UtilityMediaStudio toolId={tid} onBack={back} initialFile={tFile} onHandoff={handleHandoff} />
                )}
              </div>
            );
          })}

          {/* Live Hardware Recorders unmount on leave so camera/mic streams close cleanly */}
          {(mode === "video-recorder" || mode === "screen-recorder") && (
            <VideoRecordersStudio
              toolId={mode}
              onBack={back}
              initialFile={handoffByTool[mode]?.file ?? null}
              onHandoff={handleHandoff}
            />
          )}
          {mode === "voice-recorder" && (
            <AudioRecorderTrimStudio
              toolId={mode}
              onBack={back}
              initialFile={handoffByTool[mode]?.file ?? null}
              onHandoff={handleHandoff}
            />
          )}
        </div>
      </div>

      <StudioMobileToolDrawer
        open={mobileToolsOpen}
        activeId={activeTool?.id ?? "video-editor"}
        favorites={favorites}
        recentIds={recentIds}
        onSelectTool={(id) => selectTool(id)}
        onBackToHub={back}
        onClose={() => setMobileToolsOpen(false)}
      />

      <StudioSessionMediaDrawer
        open={sessionDrawerOpen}
        files={sessionMedia}
        activeMode={mode}
        onClose={() => setSessionDrawerOpen(false)}
        onAddFiles={(fs) => {
          registerSessionFiles(fs);
          showToast(`Added ${fs.length} file${fs.length > 1 ? "s" : ""} to Session Shelf`);
        }}
        onRemoveFile={(idx) =>
          setSessionMedia((prev) => prev.filter((_, i) => i !== idx))
        }
        onClearAll={() => {
          setSessionMedia([]);
          showToast("Cleared Session Media Shelf");
        }}
        onSendFileToTool={(targetTool, file) => selectTool(targetTool, file, [file])}
      />

      <CapCutProjectsModal
        open={projectsModalOpen}
        projects={savedProjects}
        onClose={() => setProjectsModalOpen(false)}
        onOpenProject={(id) => {
          setPendingProjectId(id);
          setProjectsModalOpen(false);
          selectTool("video-editor");
        }}
        onCreateNewProject={() => {
          setNewProjectNonce((n) => n + 1);
          setProjectsModalOpen(false);
          selectTool("video-editor");
          showToast("Started blank CapCut Studio project");
        }}
        onDuplicateProject={(id) => {
          void duplicateSavedProject(id, `proj-${Date.now()}`).then(() => {
            refreshProjects();
            showToast("Duplicated saved project");
          });
        }}
        onDeleteProject={(id) => {
          void deleteSavedProject(id).then(() => {
            refreshProjects();
            showToast("Deleted saved project");
          });
        }}
        onImportZip={(file) => {
          void importProjectFromZip(file, `proj-${Date.now()}`)
            .then(async (hydrated) => {
              await saveProjectToDb({
                ...hydrated,
                bgColor: "#050714",
                durationSec: hydrated.clips.reduce((s, c) => s + c.durationSec, 0),
              });
              refreshProjects();
              setPendingProjectId(hydrated.id);
              setProjectsModalOpen(false);
              selectTool("video-editor");
              showToast(`Imported "${hydrated.name}"`);
            })
            .catch((e) =>
              showToast(e instanceof Error ? e.message : "Could not import .mforge.zip")
            );
        }}
      />

      <StudioCommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onSelectTool={(id) => selectTool(id)}
        onOpenCustomize={() => setCustomizeOpen(true)}
        onLaunchCapCutAspect={(aspect) => selectTool("video-editor", null, [], aspect)}
      />

      <StudioCustomizeDrawer
        open={customizeOpen}
        prefs={prefs}
        onChange={updatePrefs}
        onReset={() => {
          setPrefs(DEFAULT_STUDIO_PREFS);
          saveStudioPrefs(DEFAULT_STUDIO_PREFS);
          showToast("Studio preferences reset to defaults");
        }}
        onClose={() => setCustomizeOpen(false)}
      />

      <StudioShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />

      <StudioToast message={toastMsg} />
    </div>
  );
}
