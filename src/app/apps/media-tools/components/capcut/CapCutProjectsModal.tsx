"use client";

import { Copy, FolderOpen, Plus, Trash2, Upload, X } from "lucide-react";
import type { SavedProjectSummary } from "../../lib/capcutProjectStore";
import { formatTimecode } from "../../lib/mediaUtils";

export function CapCutProjectsModal({
  open,
  projects,
  activeProjectId,
  onClose,
  onOpenProject,
  onCreateNewProject,
  onDuplicateProject,
  onDeleteProject,
  onImportZip,
}: {
  open: boolean;
  projects: SavedProjectSummary[];
  activeProjectId?: string;
  onClose: () => void;
  onOpenProject: (id: string) => void;
  onCreateNewProject: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onImportZip: (file: File) => void;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] flex flex-col rounded-2xl border border-white/15 bg-background dark:bg-[#080d1f] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-foreground/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 bg-foreground/[0.03] dark:bg-white/[0.02]">
          <div className="flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-quantum" />
            <div>
              <h2 className="text-sm font-semibold text-foreground/95">
                Saved CapCut Studio Projects
              </h2>
              <p className="text-[11px] font-mono text-foreground/50">
                Stored locally in browser IndexedDB (clips, layers, filters & titles included)
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <label className="px-2.5 py-1.5 rounded-lg border border-foreground/15 dark:border-white/15 text-[11px] font-mono text-foreground/75 hover:border-quantum/40 hover:text-quantum cursor-pointer flex items-center gap-1">
              <Upload className="w-3.5 h-3.5" />
              Import .mforge.zip
              <input
                type="file"
                accept=".zip,.mforge.zip"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) onImportZip(f);
                }}
              />
            </label>
            <button
              type="button"
              onClick={onCreateNewProject}
              className="px-3 py-1.5 rounded-lg bg-quantum/15 border border-quantum/35 text-quantum text-[11px] font-mono font-semibold hover:bg-quantum/25 cursor-pointer flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> New Project
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Saved Projects"
              className="p-1.5 rounded-lg border border-foreground/10 dark:border-white/10 text-foreground/60 hover:text-foreground cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {projects.length === 0 ? (
            <div className="py-12 text-center space-y-2 border border-dashed border-foreground/15 dark:border-white/12 rounded-xl">
              <div className="text-sm font-semibold text-foreground/80">
                No saved studio projects yet
              </div>
              <p className="text-xs text-foreground/50 max-w-md mx-auto">
                Edit a timeline in CapCut Studio and click <strong>Save Project</strong> or rely on
                automatic background saving.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {projects.map((p) => {
                const isCurrent = p.id === activeProjectId;
                return (
                  <div
                    key={p.id}
                    className={`rounded-xl border p-3 flex gap-3 transition-colors ${
                      isCurrent
                        ? "border-quantum/55 bg-quantum/8"
                        : "border-foreground/12 dark:border-white/10 bg-foreground/[0.02] dark:bg-white/[0.02] hover:border-foreground/25"
                    }`}
                  >
                    <div className="w-20 h-14 rounded-lg bg-black/40 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                      {p.thumbnailDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={p.thumbnailDataUrl}
                          alt={p.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-[10px] font-mono text-white/40">{p.aspectKey}</span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-semibold text-foreground/95 truncate">
                            {p.name}
                          </span>
                          {isCurrent && (
                            <span className="px-1.5 py-0.5 rounded bg-quantum/20 text-quantum text-[9px] font-mono uppercase">
                              Active
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-foreground/50 mt-0.5">
                          {p.aspectKey} · {formatTimecode(p.durationSec)} ·{" "}
                          {new Date(p.updatedAt).toLocaleString()}
                        </div>
                        <div className="text-[10px] font-mono text-foreground/45 mt-0.5">
                          V:{p.clipCount} · O:{p.overlayCount} · T:{p.titleCount} · A:{p.audioCount}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 mt-2">
                        <button
                          type="button"
                          onClick={() => onOpenProject(p.id)}
                          className="px-2.5 py-1 rounded-md bg-quantum/15 border border-quantum/35 text-quantum text-[10px] font-mono font-semibold hover:bg-quantum/25 cursor-pointer"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(p.id)}
                          title="Duplicate Project"
                          className="px-2 py-1 rounded-md border border-foreground/12 dark:border-white/12 text-[10px] font-mono text-foreground/65 hover:text-quantum hover:border-quantum/35 cursor-pointer flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(p.id)}
                          title="Delete Project"
                          className="ml-auto p-1 rounded-md border border-red-400/20 text-red-400/75 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
