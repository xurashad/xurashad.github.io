"use client";

import { useEffect, useRef, useState } from "react";
import {
  Film,
  Image as ImageIcon,
  LayoutTemplate,
  Music,
  Palette,
  Play,
  Sparkles,
  Square,
  Sticker,
  Upload,
  Volume2,
  Wand2,
} from "lucide-react";
import {
  DESIGN_TEMPLATES,
  generatePromptArtwork,
  generatePromptSticker,
  generateStockPhoto,
  generateStockVideo,
  renderDesignTemplate,
  ROYALTY_FREE_MUSIC_CATALOG,
  ROYALTY_FREE_SFX_CATALOG,
  STOCK_FOOTAGE_CATALOG,
  synthesizeMusicTrack,
  synthesizeSfx,
  type ArtworkStyle,
  type StickerBadgeStyle,
} from "../../lib/capcutAssets";
import { generateDemoAudio, generateDemoImage, generateDemoVideo } from "../../lib/mediaUtils";
import { InputField, SectionCard, SelectField, ToolbarBtn } from "../SharedUI";

export type BinAssetKind = "video" | "image" | "audio";

export interface BinAsset {
  id: string;
  kind: BinAssetKind;
  file: File;
  name: string;
  url: string;
  durationSec: number;
}

export type LibraryTabId = "media" | "stock" | "audio" | "design" | "ai";

export const MEDIAFORGE_DRAG_MIME = "application/x-mediaforge-asset";

export interface DragAssetPayload {
  source: "bin" | "stock-video" | "stock-photo" | "music" | "sfx" | "sticker" | "template";
  assetId?: string;
  stockId?: string;
  musicId?: string;
  sfxId?: string;
  emoji?: string;
  templateId?: string;
  headline?: string;
  subhead?: string;
  accent?: string;
}

const STICKER_PACKS: Array<{ group: string; items: string[] }> = [
  { group: "Reactions", items: ["🔥", "❤️", "😂", "🤯", "👏", "🙌", "😍", "💯"] },
  { group: "VFX & Motion", items: ["✨", "⚡", "💥", "🚀", "💫", "🌟", "🎬", "👑"] },
  { group: "Callouts", items: ["👉", "👆", "⬇️", "⚠️", "✅", "📌", "🔔", "🎯"] },
];

interface CapCutLibraryPanelProps {
  className?: string;
  style?: React.CSSProperties;
  binAssets: BinAsset[];
  onIngestFiles: (files: File[], autoAdd?: boolean) => Promise<void>;
  onAddBinToTimeline: (asset: BinAsset) => void;
  onAddBinAsPip: (asset: BinAsset) => void;
  onAddSticker: (emoji: string) => void;
  onAddGeneratedFile: (file: File, target: "timeline" | "pip" | "audio") => Promise<void>;
  onOpenPhotoEditor: (file?: File) => void;
}

export function CapCutLibraryPanel({
  className = "w-full xl:w-72 shrink-0",
  style,
  binAssets,
  onIngestFiles,
  onAddBinToTimeline,
  onAddBinAsPip,
  onAddSticker,
  onAddGeneratedFile,
  onOpenPhotoEditor,
}: CapCutLibraryPanelProps) {
  const [tab, setTab] = useState<LibraryTabId>("media");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  // Design Template controls
  const [selectedTpl, setSelectedTpl] = useState(DESIGN_TEMPLATES[0].id);
  const [tplHeadline, setTplHeadline] = useState(DESIGN_TEMPLATES[0].defaultHeadline);
  const [tplSubhead, setTplSubhead] = useState(DESIGN_TEMPLATES[0].defaultSubhead);
  const [tplAccent, setTplAccent] = useState("#00c3f5");

  // AI Image & Sticker generators
  const [artPrompt, setArtPrompt] = useState("cosmic neon cyber sunset aurora");
  const [artStyle, setArtStyle] = useState<ArtworkStyle>("cyberpunk");
  const [stickerText, setStickerText] = useState("SUBSCRIBE!");
  const [stickerStyle, setStickerStyle] = useState<StickerBadgeStyle>("neon-badge");
  const [stickerColor, setStickerColor] = useState("#00c3f5");

  const stopAudioPreview = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewingId(null);
  };

  useEffect(() => {
    return () => {
      if (previewAudioRef.current) previewAudioRef.current.pause();
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    };
  }, []);

  const toggleSoundPreview = (id: string, kind: "music" | "sfx") => {
    if (previewingId === id) {
      stopAudioPreview();
      return;
    }
    stopAudioPreview();
    const file = kind === "music" ? synthesizeMusicTrack(id, 6) : synthesizeSfx(id);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    const a = new Audio(url);
    previewAudioRef.current = a;
    a.onended = () => setPreviewingId(null);
    setPreviewingId(id);
    void a.play().catch(() => {});
  };

  const setDragPayload = (e: React.DragEvent, payload: DragAssetPayload) => {
    e.dataTransfer.setData(MEDIAFORGE_DRAG_MIME, JSON.stringify(payload));
    e.dataTransfer.effectAllowed = "copy";
  };

  return (
    <div
      style={style}
      className={`flex flex-col min-w-0 min-h-0 ${className}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const fs = Array.from(e.dataTransfer.files ?? []);
        if (fs.length) void onIngestFiles(fs, true);
      }}
    >
      <SectionCard className="flex-1 flex flex-col gap-3 min-h-0">
      {/* Library Tabs */}
      <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-foreground/[0.05] border border-foreground/10">
        {(
          [
            { id: "media", label: "Media", icon: Film },
            { id: "stock", label: "Stock", icon: Sparkles },
            { id: "audio", label: "Audio", icon: Music },
            { id: "design", label: "Design", icon: LayoutTemplate },
            { id: "ai", label: "AI Lab", icon: Wand2 },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px] font-mono transition-all cursor-pointer ${
              tab === id
                ? "bg-quantum/20 text-quantum font-semibold border border-quantum/35"
                : "text-foreground/60 hover:text-foreground"
            }`}
          >
            <Icon size={12} />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: MEDIA BIN */}
      {tab === "media" && (
        <div className="space-y-2.5 flex-1 overflow-y-auto pr-1 min-h-0">
          <div className="grid grid-cols-3 gap-1.5">
            <label className="flex flex-col items-center gap-1 p-2 rounded-xl border border-quantum/30 bg-quantum/8 text-quantum text-[11px] font-semibold cursor-pointer hover:bg-quantum/15">
              <Film size={14} /> + Video
              <input
                type="file"
                accept="video/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  if (fs.length) void onIngestFiles(fs, true);
                }}
              />
            </label>
            <label className="flex flex-col items-center gap-1 p-2 rounded-xl border border-amber-500/30 bg-amber-500/8 text-amber-500 text-[11px] font-semibold cursor-pointer hover:bg-amber-500/15">
              <ImageIcon size={14} /> + Photo
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  if (fs.length) void onIngestFiles(fs, true);
                }}
              />
            </label>
            <label className="flex flex-col items-center gap-1 p-2 rounded-xl border border-olive/35 bg-olive/10 text-olive-500 text-[11px] font-semibold cursor-pointer hover:bg-olive/20">
              <Music size={14} /> + Sound
              <input
                type="file"
                accept="audio/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  const fs = Array.from(e.target.files ?? []);
                  if (fs.length) void onIngestFiles(fs, true);
                }}
              />
            </label>
          </div>

          <p className="text-[10px] font-mono text-foreground/45 flex items-center gap-1">
            <Upload size={10} /> Drag items below onto V1, O1 (PiP) or A1 timeline tracks
          </p>

          <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
            {binAssets.map((a) => (
              <div
                key={a.id}
                draggable
                onDragStart={(e) => setDragPayload(e, { source: "bin", assetId: a.id })}
                className="p-2 rounded-xl border border-foreground/10 bg-foreground/[0.03] hover:border-quantum/40 flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-medium truncate">
                    <span
                      className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded ${
                        a.kind === "video"
                          ? "bg-quantum/15 text-quantum"
                          : a.kind === "image"
                          ? "bg-amber-500/15 text-amber-500"
                          : "bg-olive/15 text-olive-500"
                      }`}
                    >
                      {a.kind}
                    </span>
                    <span className="truncate">{a.name}</span>
                  </div>
                  <div className="text-[10px] font-mono text-foreground/45 mt-0.5">
                    {a.durationSec.toFixed(1)}s
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onAddBinToTimeline(a)}
                    className="text-[10px] font-mono px-1.5 py-1 rounded-lg bg-quantum/15 text-quantum hover:bg-quantum/25 cursor-pointer"
                    title="Append to timeline"
                  >
                    + Track
                  </button>
                  {(a.kind === "image" || a.kind === "video") && (
                    <button
                      type="button"
                      onClick={() => onAddBinAsPip(a)}
                      className="text-[10px] font-mono px-1.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 cursor-pointer"
                      title="Layer as Picture-in-Picture Overlay (O1)"
                    >
                      + PiP
                    </button>
                  )}
                  {a.kind === "image" && (
                    <button
                      type="button"
                      onClick={() => onOpenPhotoEditor(a.file)}
                      className="text-[10px] font-mono px-1.5 py-1 rounded-lg border border-foreground/15 text-foreground/70 hover:text-quantum cursor-pointer"
                      title="Open in Standalone Layer Photo Editor"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-foreground/10 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={async () => onIngestFiles([await generateDemoVideo(3)], true)}
              className="text-[10px] font-mono px-2 py-1 rounded-lg border border-foreground/12 hover:border-quantum text-foreground/70 cursor-pointer"
            >
              + Demo Video
            </button>
            <button
              type="button"
              onClick={async () => onIngestFiles([await generateDemoImage("cosmos")], true)}
              className="text-[10px] font-mono px-2 py-1 rounded-lg border border-foreground/12 hover:border-quantum text-foreground/70 cursor-pointer"
            >
              + Demo Photo
            </button>
            <button
              type="button"
              onClick={async () => onIngestFiles([await generateDemoAudio(4)], true)}
              className="text-[10px] font-mono px-2 py-1 rounded-lg border border-foreground/12 hover:border-quantum text-foreground/70 cursor-pointer"
            >
              + Demo Music
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: STOCK FOOTAGE & BACKDROPS */}
      {tab === "stock" && (
        <div className="space-y-2 flex-1 min-h-0 overflow-y-auto pr-1">
          <p className="text-[10px] font-mono text-foreground/50">
            Click or drag procedural HD footage &amp; backdrops directly onto V1 or O1.
          </p>
          {STOCK_FOOTAGE_CATALOG.map((st) => (
            <div
              key={st.id}
              draggable
              onDragStart={(e) =>
                setDragPayload(e, {
                  source: st.category === "Backdrop" ? "stock-photo" : "stock-video",
                  stockId: st.id,
                })
              }
              className="p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03] hover:border-quantum/40 flex items-center justify-between gap-2 cursor-grab"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-7 rounded-full shrink-0"
                  style={{ backgroundColor: st.accent }}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{st.label}</div>
                  <div className="text-[10px] font-mono text-foreground/50">{st.category}</div>
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button
                  type="button"
                  disabled={busyId === st.id}
                  onClick={async () => {
                    setBusyId(st.id);
                    try {
                      const f =
                        st.category === "Backdrop"
                          ? await generateStockPhoto(st.id)
                          : await generateStockVideo(st.id, 3.5);
                      await onAddGeneratedFile(f, "timeline");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="text-[10px] font-mono px-2 py-1 rounded-lg bg-quantum/15 text-quantum hover:bg-quantum/25 cursor-pointer disabled:opacity-40"
                >
                  {busyId === st.id ? "Render…" : "+ V1"}
                </button>
                <button
                  type="button"
                  disabled={busyId === st.id}
                  onClick={async () => {
                    setBusyId(st.id);
                    try {
                      const f =
                        st.category === "Backdrop"
                          ? await generateStockPhoto(st.id)
                          : await generateStockVideo(st.id, 3.5);
                      await onAddGeneratedFile(f, "pip");
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="text-[10px] font-mono px-2 py-1 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 cursor-pointer disabled:opacity-40"
                >
                  + PiP
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: ROYALTY-FREE MUSIC & SFX */}
      {tab === "audio" && (
        <div className="space-y-3 flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-foreground/55 flex items-center gap-1">
              <Music size={10} /> Royalty-Free Music (Drag to A1)
            </span>
            {ROYALTY_FREE_MUSIC_CATALOG.map((m) => (
              <div
                key={m.id}
                draggable
                onDragStart={(e) => setDragPayload(e, { source: "music", musicId: m.id })}
                className="p-2 rounded-xl border border-foreground/10 bg-foreground/[0.03] hover:border-olive/45 flex items-center justify-between gap-2 cursor-grab"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium truncate">{m.title}</div>
                  <div className="text-[10px] font-mono text-foreground/50">
                    {m.genre} · {m.bpm} BPM · {m.mood}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleSoundPreview(m.id, "music")}
                    className="p-1.5 rounded-lg border border-foreground/12 hover:text-quantum cursor-pointer"
                    title="Preview Track"
                  >
                    {previewingId === m.id ? <Square size={10} /> : <Play size={10} />}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const f = synthesizeMusicTrack(m.id, 10);
                      await onAddGeneratedFile(f, "audio");
                    }}
                    className="text-[10px] font-mono px-2 py-1 rounded-lg bg-olive/15 text-olive-500 hover:bg-olive/25 cursor-pointer"
                  >
                    + A1
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-foreground/10 space-y-1.5">
            <span className="text-[10px] font-mono uppercase text-foreground/55 flex items-center gap-1">
              <Volume2 size={10} /> Sound Effects (SFX)
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {ROYALTY_FREE_SFX_CATALOG.map((sx) => (
                <div
                  key={sx.id}
                  draggable
                  onDragStart={(e) => setDragPayload(e, { source: "sfx", sfxId: sx.id })}
                  className="p-2 rounded-xl border border-foreground/10 bg-foreground/[0.03] flex items-center justify-between gap-1 cursor-grab"
                >
                  <button
                    type="button"
                    onClick={() => toggleSoundPreview(sx.id, "sfx")}
                    className="text-[11px] truncate text-left hover:text-quantum cursor-pointer"
                    title="Click to preview SFX"
                  >
                    {sx.emoji} {sx.label}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const f = synthesizeSfx(sx.id);
                      await onAddGeneratedFile(f, "audio");
                    }}
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-olive/15 text-olive-500 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DESIGN TEMPLATES, STICKERS & PHOTO STUDIO */}
      {tab === "design" && (
        <div className="space-y-3 flex-1 min-h-0 overflow-y-auto pr-1">
          <ToolbarBtn
            variant="secondary"
            className="w-full"
            onClick={() => {
              const imgAsset = binAssets.find((a) => a.kind === "image");
              onOpenPhotoEditor(imgAsset?.file);
            }}
          >
            <Palette size={13} /> Open Standalone Layer Photo Editor ↗
          </ToolbarBtn>

          <div className="space-y-2 p-2.5 rounded-xl border border-foreground/10 bg-foreground/[0.03]">
            <span className="text-[10px] font-mono uppercase text-quantum">
              Banner / Poster / Thumbnail Maker
            </span>
            <SelectField
              label="Template"
              value={selectedTpl}
              onChange={(e) => {
                const tpl = DESIGN_TEMPLATES.find((d) => d.id === e.target.value);
                setSelectedTpl(e.target.value);
                if (tpl) {
                  setTplHeadline(tpl.defaultHeadline);
                  setTplSubhead(tpl.defaultSubhead);
                }
              }}
            >
              {DESIGN_TEMPLATES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </SelectField>
            <InputField
              label="Headline"
              value={tplHeadline}
              onChange={(e) => setTplHeadline(e.target.value)}
            />
            <InputField
              label="Subheadline"
              value={tplSubhead}
              onChange={(e) => setTplSubhead(e.target.value)}
            />
            <div className="flex items-center justify-between gap-2">
              <input
                type="color"
                value={tplAccent}
                onChange={(e) => setTplAccent(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border-0 bg-transparent"
                title="Accent Color"
              />
              <button
                type="button"
                onClick={async () => {
                  const f = await renderDesignTemplate(selectedTpl, tplHeadline, tplSubhead, tplAccent);
                  await onAddGeneratedFile(f, "timeline");
                }}
                className="text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-quantum/15 text-quantum hover:bg-quantum/25 cursor-pointer"
              >
                + Slide V1
              </button>
              <button
                type="button"
                onClick={async () => {
                  const f = await renderDesignTemplate(selectedTpl, tplHeadline, tplSubhead, tplAccent);
                  await onAddGeneratedFile(f, "pip");
                }}
                className="text-[11px] font-mono px-2.5 py-1.5 rounded-lg bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 cursor-pointer"
              >
                + Overlay O1
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-mono uppercase text-foreground/55 flex items-center gap-1">
              <Sticker size={10} /> Sticker Packs (Drag or Click)
            </span>
            {STICKER_PACKS.map((pk) => (
              <div key={pk.group} className="space-y-1">
                <div className="text-[10px] font-mono text-foreground/45">{pk.group}</div>
                <div className="flex flex-wrap gap-1">
                  {pk.items.map((em) => (
                    <button
                      key={em}
                      type="button"
                      draggable
                      onDragStart={(e) => setDragPayload(e, { source: "sticker", emoji: em })}
                      onClick={() => onAddSticker(em)}
                      className="w-8 h-8 rounded-lg border border-foreground/12 hover:border-quantum text-base flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: AI IMAGE & STICKER LAB */}
      {tab === "ai" && (
        <div className="space-y-3 flex-1 min-h-0 overflow-y-auto pr-1">
          <div className="space-y-2 p-2.5 rounded-xl border border-quantum/25 bg-quantum/[0.04]">
            <span className="text-[10px] font-mono uppercase text-quantum flex items-center gap-1">
              <Sparkles size={10} /> Procedural AI Image Generator
            </span>
            <InputField
              label="Prompt Keywords"
              value={artPrompt}
              onChange={(e) => setArtPrompt(e.target.value)}
              placeholder="e.g. neon cyberpunk sunset, fire desert, forest"
            />
            <SelectField
              label="Art Style"
              value={artStyle}
              onChange={(e) => setArtStyle(e.target.value as ArtworkStyle)}
            >
              <option value="cyberpunk">Cyberpunk Neon</option>
              <option value="cinematic">Cinematic Glow</option>
              <option value="abstract-3d">Abstract Rings</option>
              <option value="retro-poster">Retro Synth Sun</option>
              <option value="watercolor">Soft Dream Wash</option>
              <option value="minimal">Minimal Gradient</option>
            </SelectField>
            <div className="flex gap-1.5">
              <ToolbarBtn
                className="flex-1"
                onClick={async () => {
                  const f = await generatePromptArtwork(artPrompt, artStyle);
                  await onAddGeneratedFile(f, "timeline");
                }}
              >
                Generate → V1
              </ToolbarBtn>
              <ToolbarBtn
                variant="secondary"
                onClick={async () => {
                  const f = await generatePromptArtwork(artPrompt, artStyle);
                  await onAddGeneratedFile(f, "pip");
                }}
              >
                → PiP
              </ToolbarBtn>
            </div>
          </div>

          <div className="space-y-2 p-2.5 rounded-xl border border-nebula/25 bg-nebula/[0.04]">
            <span className="text-[10px] font-mono uppercase text-nebula-400 flex items-center gap-1">
              <Sticker size={10} /> AI Sticker Badge Generator
            </span>
            <InputField
              label="Sticker Label"
              value={stickerText}
              onChange={(e) => setStickerText(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-2">
              <SelectField
                label="Badge Style"
                value={stickerStyle}
                onChange={(e) => setStickerStyle(e.target.value as StickerBadgeStyle)}
              >
                <option value="neon-badge">Neon Pill</option>
                <option value="comic-burst">Comic Burst</option>
                <option value="glossy-pill">Glossy Pill</option>
                <option value="holo-tag">Holo Dark</option>
                <option value="stamp">Tilted Stamp</option>
              </SelectField>
              <div className="flex flex-col justify-end">
                <label className="text-[10px] font-mono text-foreground/60 mb-1">Accent</label>
                <input
                  type="color"
                  value={stickerColor}
                  onChange={(e) => setStickerColor(e.target.value)}
                  className="w-full h-9 rounded-lg cursor-pointer bg-transparent"
                />
              </div>
            </div>
            <ToolbarBtn
              variant="secondary"
              className="w-full"
              onClick={async () => {
                const f = await generatePromptSticker(stickerText, stickerStyle, stickerColor);
                await onAddGeneratedFile(f, "pip");
              }}
            >
              Create Die-Cut Sticker → O1
            </ToolbarBtn>
          </div>
        </div>
      )}
      </SectionCard>
    </div>
  );
}
