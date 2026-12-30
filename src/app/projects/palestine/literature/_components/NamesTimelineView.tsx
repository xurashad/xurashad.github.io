"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Globe2,
  History,
  ScrollText,
} from "lucide-react";
import {
  PALESTINE_NAMES_TIMELINE,
  PHONETIC_CHAIN,
  type NameEraGroup,
} from "../_data/namesTimelineData";
import type { LitLang } from "../_data/poetryAndVoicesData";

interface NamesTimelineViewProps {
  lang: LitLang;
  selectedStageId: string;
  onSelectStageId: (id: string) => void;
}

const ERA_GROUPS: Array<{ id: "all" | NameEraGroup; labelEn: string; labelAr: string }> = [
  { id: "all", labelEn: "All 12 Eras", labelAr: "جميع العصور (12)" },
  { id: "bronze-iron", labelEn: "Bronze & Iron Age", labelAr: "البرونزي والحديدي" },
  { id: "classical-byzantine", labelEn: "Classical & Byzantine", labelAr: "الكلاسيكي والبيزنطي" },
  { id: "islamic-medieval", labelEn: "Islamic & Medieval", labelAr: "الإسلامي والوسيط" },
  { id: "ottoman-modern", labelEn: "Ottoman & Modern", labelAr: "العثماني والحديث" },
];

export function NamesTimelineView({
  lang,
  selectedStageId,
  onSelectStageId,
}: NamesTimelineViewProps) {
  const isAr = lang === "ar";
  const [groupFilter, setGroupFilter] = useState<"all" | NameEraGroup>("all");
  const railRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const filteredStages = useMemo(() => {
    if (groupFilter === "all") return PALESTINE_NAMES_TIMELINE;
    return PALESTINE_NAMES_TIMELINE.filter((s) => s.eraGroup === groupFilter);
  }, [groupFilter]);

  const activeStage = useMemo(() => {
    return (
      PALESTINE_NAMES_TIMELINE.find((s) => s.id === selectedStageId) ??
      PALESTINE_NAMES_TIMELINE[2]
    );
  }, [selectedStageId]);

  const selectAndSync = (stageId: string) => {
    const target = PALESTINE_NAMES_TIMELINE.find((s) => s.id === stageId);
    if (target && groupFilter !== "all" && target.eraGroup !== groupFilter) {
      setGroupFilter("all");
    }
    onSelectStageId(stageId);
    window.setTimeout(() => {
      railRefs.current[stageId]?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 40);
  };

  const activeIdx = PALESTINE_NAMES_TIMELINE.findIndex((s) => s.id === activeStage.id);
  const prevStage = activeIdx > 0 ? PALESTINE_NAMES_TIMELINE[activeIdx - 1] : null;
  const nextStage =
    activeIdx >= 0 && activeIdx < PALESTINE_NAMES_TIMELINE.length - 1
      ? PALESTINE_NAMES_TIMELINE[activeIdx + 1]
      : null;

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <header className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-[0.2em]" style={{ color: "var(--diwan-gold)" }}>
          <History size={12} />
          {isAr ? "تاريخ وتطوّر الاسم" : "Toponymic Continuity · 3,200+ Years"}
        </div>
        <h1 className="diwan-serif text-3xl sm:text-5xl font-bold leading-tight" style={{ color: "var(--diwan-ink)" }}>
          {isAr ? "ماذا سمّت الشعوب فلسطين عبر التاريخ؟" : "What People Called Palestine Throughout History"}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
          {isAr
            ? "من «كنعان» و«بيلست» في نقوش مصر القديمة (1177 ق.م) إلى «بالاشْتو» الآشورية و«بالايستينه» اليونانية و«سوريا فلسطين» الرومانية و«جند فلسطين» الإسلامي حتى «فلسطين» الحديثة."
            : "Trace every documented endonym and exonym across empires and alphabets—from Canaan and Egyptian Peleset (P-r-s-t, 1177 BCE) through Palashtu, Palaistinē, Syria Palaestina, Jund Filastin, and modern Palestine."}
        </p>
      </header>

      {/* Interactive Phonetic Evolution Chain */}
      <section className="diwan-card rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-ink-muted)" }}>
          {isAr ? "السلسلة الصوتية المتصلة للاسم (اضغط للانتقال):" : "Unbroken Phonetic Chain (Tap any link to inspect):"}
        </div>
        <div className="diwan-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
          {PHONETIC_CHAIN.map((node, idx) => {
            const isSelected = activeStage.id === node.stageId;
            return (
              <React.Fragment key={node.stageId}>
                <button
                  type="button"
                  onClick={() => selectAndSync(node.stageId)}
                  className="shrink-0 rounded-xl border px-3.5 py-2.5 text-center cursor-pointer transition-all"
                  style={
                    isSelected
                      ? {
                          background: "var(--diwan-crimson-solid)",
                          borderColor: "var(--diwan-gold)",
                          color: "#FFFDF9",
                        }
                      : {
                          background: "var(--diwan-surface-alt)",
                          borderColor: "var(--diwan-border)",
                          color: "var(--diwan-ink)",
                        }
                  }
                >
                  <div className="text-sm font-bold leading-tight whitespace-nowrap">{node.script}</div>
                  <div className="text-[11px] font-semibold opacity-90 whitespace-nowrap">{node.label}</div>
                  <div className="text-[9px] diwan-mono opacity-75 mt-0.5 whitespace-nowrap">{node.era}</div>
                </button>
                {idx < PHONETIC_CHAIN.length - 1 && (
                  <ArrowRight
                    size={14}
                    className={`shrink-0 ${isAr ? "rotate-180" : ""}`}
                    style={{ color: "var(--diwan-gold)", opacity: 0.7 }}
                    aria-hidden="true"
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </section>

      {/* Era Filter Chips */}
      <div className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
        {ERA_GROUPS.map((g) => {
          const active = groupFilter === g.id;
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setGroupFilter(g.id)}
              className="shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
              style={
                active
                  ? {
                      background: "var(--diwan-gold-soft)",
                      borderColor: "var(--diwan-gold)",
                      color: "var(--diwan-gold)",
                    }
                  : {
                      background: "var(--diwan-surface)",
                      borderColor: "var(--diwan-border)",
                      color: "var(--diwan-ink-soft)",
                    }
              }
            >
              {isAr ? g.labelAr : g.labelEn}
            </button>
          );
        })}
      </div>

      {/* Split Layout: Vertical Rail + Sticky Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sticky Inspector first on mobile for instant clarity */}
        <div className="lg:col-span-6 lg:order-2 lg:sticky lg:top-24">
          <article className="diwan-verse-card rounded-3xl p-6 sm:p-7 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="rounded-full px-3 py-1 text-[11px] diwan-mono font-bold"
                style={{
                  background: "var(--diwan-crimson-soft)",
                  color: "var(--diwan-crimson)",
                }}
              >
                {String(activeStage.order).padStart(2, "0")} / {PALESTINE_NAMES_TIMELINE.length} ·{" "}
                {isAr ? activeStage.periodAr : activeStage.periodEn}
              </span>
            </div>

            <div
              className="rounded-2xl border p-5 text-center space-y-2"
              style={{
                background: "var(--diwan-surface-alt)",
                borderColor: "var(--diwan-border-strong)",
              }}
            >
              <div className="diwan-accent-text text-3xl sm:text-4xl font-bold tracking-wide" style={{ color: activeStage.accentColor }}>
                {activeStage.nameNative}
              </div>
              <div className="diwan-serif text-xl sm:text-2xl font-bold" style={{ color: "var(--diwan-ink)" }}>
                {activeStage.transliteration}
              </div>
              <div className="diwan-arabic text-lg" style={{ color: "var(--diwan-gold)" }}>
                {activeStage.nameAr}
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <div className="text-[11px] diwan-mono uppercase tracking-wider mb-1" style={{ color: "var(--diwan-gold)" }}>
                  {isAr ? "الحضارة / الجهة" : "Civilization / People"}
                </div>
                <p className="text-sm font-semibold" style={{ color: "var(--diwan-ink)" }}>
                  {isAr ? activeStage.civilizationAr : activeStage.civilizationEn}
                </p>
              </div>

              <div className="rounded-xl border p-4 space-y-1.5" style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}>
                <div className="flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-olive)" }}>
                  <ScrollText size={12} />
                  {isAr ? "الشاهد الأثري أو الأدبي" : "Primary Witness / Artifact"}
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--diwan-ink)" }}>
                  {isAr ? activeStage.artifactAr : activeStage.artifactEn}
                </p>
              </div>

              <div className="rounded-xl border p-4 space-y-1.5" style={{ background: "var(--diwan-surface-alt)", borderColor: "var(--diwan-border)" }}>
                <div className="flex items-center gap-1.5 text-[11px] diwan-mono uppercase tracking-wider" style={{ color: "var(--diwan-gold)" }}>
                  <Globe2 size={12} />
                  {isAr ? "النطاق الجغرافي" : "Geographic Scope"}
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
                  {isAr ? activeStage.scopeAr : activeStage.scopeEn}
                </p>
              </div>

              <div>
                <div className="text-[11px] diwan-mono uppercase tracking-wider mb-1" style={{ color: "var(--diwan-crimson)" }}>
                  {isAr ? "التطور اللغوي والتاريخي" : "Etymological & Historical Note"}
                </div>
                <p className="text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
                  {isAr ? activeStage.etymologyNoteAr : activeStage.etymologyNoteEn}
                </p>
              </div>
            </div>

            <div className="pt-4 border-t flex items-center justify-between gap-2" style={{ borderColor: "var(--diwan-border)" }}>
              <button
                type="button"
                disabled={!prevStage}
                onClick={() => prevStage && selectAndSync(prevStage.id)}
                className="diwan-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <ArrowLeft size={13} className={isAr ? "rotate-180" : ""} />
                <span>{prevStage ? prevStage.transliteration : (isAr ? "البداية" : "Start")}</span>
              </button>
              <button
                type="button"
                disabled={!nextStage}
                onClick={() => nextStage && selectAndSync(nextStage.id)}
                className="diwan-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <span>{nextStage ? nextStage.transliteration : (isAr ? "النهاية" : "Latest")}</span>
                <ArrowRight size={13} className={isAr ? "rotate-180" : ""} />
              </button>
            </div>
          </article>
        </div>

        {/* Vertical Timeline Rail */}
        <div className="lg:col-span-6 lg:order-1 diwan-timeline-rail space-y-3">
          {filteredStages.map((stage) => {
            const active = stage.id === activeStage.id;
            return (
              <button
                key={stage.id}
                ref={(el) => {
                  railRefs.current[stage.id] = el;
                }}
                type="button"
                onClick={() => selectAndSync(stage.id)}
                className="relative flex w-full items-start gap-4 rounded-2xl border p-4 text-start cursor-pointer transition-all"
                style={
                  active
                    ? {
                        background: "var(--diwan-surface-elevated)",
                        borderColor: "var(--diwan-gold)",
                        boxShadow: "var(--diwan-shadow)",
                      }
                    : {
                        background: "var(--diwan-surface)",
                        borderColor: "var(--diwan-border)",
                      }
                }
              >
                <span
                  className="diwan-accent-text relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-[11px] diwan-mono font-bold"
                  style={{
                    background: active ? stage.accentColor : "var(--diwan-bg)",
                    borderColor: active ? "#FFFDF9" : stage.accentColor,
                    color: active ? "#0F0B0A" : stage.accentColor,
                  }}
                >
                  {stage.order}
                </span>

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <span className="text-[11px] diwan-mono font-semibold" style={{ color: "var(--diwan-gold)" }}>
                      {isAr ? stage.periodAr : stage.periodEn}
                    </span>
                    <span className="diwan-accent-text text-xs font-bold truncate" style={{ color: stage.accentColor }}>
                      {stage.nameNative}
                    </span>
                  </div>
                  <div className="diwan-serif text-xl font-bold leading-snug" style={{ color: "var(--diwan-ink)" }}>
                    {stage.transliteration}
                  </div>
                  <div className="text-xs truncate" style={{ color: "var(--diwan-ink-muted)" }}>
                    {isAr ? stage.civilizationAr : stage.civilizationEn}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
