"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Download,
  Feather,
  FileText,
  History,
  Quote,
  ScrollText,
  Sparkles,
} from "lucide-react";
import type { AuthorId, LitLang } from "../_data/poetryAndVoicesData";
import { MUQADDASI_PDF_META } from "../_data/booksLibraryData";
import type { LitView } from "./LiteratureNavbar";

interface SpotlightItem {
  id: string;
  labelEn: string;
  labelAr: string;
  quoteEn: string;
  quoteAr: string;
  authorEn: string;
  authorAr: string;
  workEn: string;
  workAr: string;
  accent: string;
  onRead: () => void;
}

interface LiteratureHomeViewProps {
  lang: LitLang;
  onNavigateView: (view: LitView) => void;
  onOpenAuthor: (authorId: AuthorId | "voices") => void;
  onOpenPdf: (page: number) => void;
  onCopyText: (text: string, id: string) => void;
  copiedId: string | null;
}

export function LiteratureHomeView({
  lang,
  onNavigateView,
  onOpenAuthor,
  onOpenPdf,
  onCopyText,
  copiedId,
}: LiteratureHomeViewProps) {
  const isAr = lang === "ar";
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  const spotlights: SpotlightItem[] = [
    {
      id: "spot-darwish",
      labelEn: "Mahmoud Darwish",
      labelAr: "محمود درويش",
      quoteEn:
        "We have on this earth what makes life worth living: on this earth, the lady of earth, the mother of all beginnings, the mother of all endings. She was called Palestine. She became called Palestine.",
      quoteAr:
        "عَلَى هَذِهِ الأَرْضِ مَا يَسْتَحِقُّ الحَيَاةْ: عَلَى هَذِهِ الأَرْضِ سَيِّدَةُ الأَرْضِ، أُمُّ البِدَايَاتِ، أُمُّ النِّهَايَاتِ. كَانَتْ تُسَمَّى فِلِسْطِين. صَارَتْ تُسَمَّى فِلِسْطِين.",
      authorEn: "Mahmoud Darwish",
      authorAr: "محمود درويش",
      workEn: "On This Earth What Makes Life Worth Living (1986)",
      workAr: "على هذه الأرض ما يستحق الحياة (1986)",
      accent: "#F05662",
      onRead: () => onOpenAuthor("darwish"),
    },
    {
      id: "spot-kanafani",
      labelEn: "Ghassan Kanafani",
      labelAr: "غسان كنفاني",
      quoteEn:
        "Everything in this world can be robbed and stolen, except one thing: this love that emanates from a human being towards a solid commitment to a conviction or cause.",
      quoteAr:
        "كل شيء في هذا العالم يمكن أن يُسرق ويُنهب، إلّا شيء واحد: ذلك الحبّ الذي يخرج من قلب الإنسان تجاه التزام صلب بقناعة أو قضية.",
      authorEn: "Ghassan Kanafani",
      authorAr: "غسان كنفاني",
      workEn: "Letters & Essays (1969)",
      workAr: "رسائل ومقالات غسان كنفاني",
      accent: "#E8BE68",
      onRead: () => onOpenAuthor("kanafani"),
    },
    {
      id: "spot-alareer",
      labelEn: "Refaat Alareer",
      labelAr: "رفعت العرعير",
      quoteEn: "If I must die, you must live to tell my story… If I must die, let it bring hope, let it be a tale.",
      quoteAr: "إن كان لا بدّ لي أن أموت، فلا بدّ أن تعيش أنت لتروي حكايتي… إن كان لا بدّ لي أن أموت، فليبعث موتي أملاً، وليكن حكاية.",
      authorEn: "Refaat Alareer",
      authorAr: "رفعت العرعير",
      workEn: "If I Must Die (Gaza, November 2023)",
      workAr: "إن كان لا بدّ لي أن أموت (غزة، 2023)",
      accent: "#8AB070",
      onRead: () => onOpenAuthor("alareer"),
    },
    {
      id: "spot-muqaddasi",
      labelEn: "Al-Muqaddasi · 985 CE",
      labelAr: "المقدسي · 985 م",
      quoteEn:
        "Ar-Ramla is the capital of Palestine—radiant, finely built, with wholesome water and abundant fruit. In all Islam there is no mosque more splendid than its White Mosque.",
      quoteAr:
        "الرَّمْلَةُ قصبةُ فلسطين بهيّة حسنة البناء خفيفة الماء مريّة واسعة الفواكه… ليس في الإسلام أبهى من جامعها ولا أبرك من كورتها.",
      authorEn: "Shams al-Din al-Muqaddasi",
      authorAr: "شمس الدين المقدسي البشّاري",
      workEn: "Ahsan al-Taqasim (p. 143 · Embedded PDF)",
      workAr: "أحسن التقاسيم في معرفة الأقاليم (ص 143)",
      accent: "#E8BE68",
      onRead: () => onOpenPdf(143),
    },
  ];

  const activeSpot = spotlights[spotlightIdx];

  const stats = [
    { value: "3,200+", labelEn: "Years of Written Witness", labelAr: "عاماً من التوثيق الأدبي", subEn: "1177 BCE – Present", subAr: "1177 ق.م – الحاضر" },
    { value: "12", labelEn: "Historic Names Traced", labelAr: "اسماً تاريخياً موثّقاً", subEn: "Peleset → Filastin", subAr: "بيلست ← فلسطين" },
    { value: "23", labelEn: "Ancient Scrolls & Texts", labelAr: "نصاً ومخطوطاً قديماً", subEn: "Egypt, Greece, Rome & Islam", subAr: "مصر واليونان وروما والعرب" },
    { value: "28 + PDF", labelEn: "Books & 985 CE Manuscript", labelAr: "كتاباً ومخطوطاً (985 م)", subEn: "358 pp. hosted locally", subAr: "358 صفحة قابلة للتصفح" },
  ];

  const modules = [
    {
      view: "poetry" as LitView,
      icon: Feather,
      titleEn: "Poetry & Sayings Atelier",
      titleAr: "ديوان الشعر والأقوال",
      descEn:
        "Side-by-side Arabic & English verses of Mahmoud Darwish, authentic sayings from Ghassan Kanafani, Refaat Alareer's full poem 'If I Must Die,' and iconic Palestinian voices.",
      descAr:
        "قصائد محمود درويش بالعربية والإنجليزية، ومقولات غسان كنفاني الموثقة، وقصيدة رفعت العرعير الكاملة، وأصوات خالدة من فدوى وإبراهيم طوقان وتوفيق زياد وسميح القاسم.",
      chipsEn: ["Mahmoud Darwish", "Ghassan Kanafani", "Refaat Alareer"],
      chipsAr: ["محمود درويش", "غسان كنفاني", "رفعت العرعير"],
      ctaEn: "Open Poetry Atelier",
      ctaAr: "افتح ديوان الشعر",
      accent: "#F05662",
    },
    {
      view: "scrolls" as LitView,
      icon: ScrollText,
      titleEn: "Ancient Scrolls & Literary Mentions",
      titleAr: "المخطوطات والنصوص القديمة",
      descEn:
        "23 chronological primary sources from Ramesses III's Medinet Habu reliefs (1177 BCE) and Herodotus to Ovid, Pomponius Mela, al-Muqaddasi, and Shakespeare.",
      descAr:
        "23 مصدراً أولياً مرتباً زمنياً من نقوش مدينة هابو (1177 ق.م) وهيرودوت إلى أوفيد وبومبونيوس ميلا والمقدسي وشكسبير.",
      chipsEn: ["Medinet Habu", "Herodotus", "Ovid & Mela"],
      chipsAr: ["مدينة هابو", "هيرودوت", "أوفيد وميلا"],
      ctaEn: "Explore Ancient Archive",
      ctaAr: "استكشف المخطوطات",
      accent: "#8AB070",
    },
    {
      view: "timeline" as LitView,
      icon: History,
      titleEn: "What People Called Palestine",
      titleAr: "تاريخ تسمية فلسطين عبر العصور",
      descEn:
        "Interactive etymological timeline tracing the unbroken chain from Canaan and Egyptian Peleset (P-r-s-t) through Palashtu, Palaistinē, Jund Filastin, and modern Palestine.",
      descAr:
        "خط زمني تفاعلي يتتبع السلسلة الصوتية المتصلة من كنعان و«بيلست» المصرية إلى بالاشْتو وبالايستينه وجند فلسطين وفلسطين الحديثة.",
      chipsEn: ["P-r-s-t (Egypt)", "Palashtu", "Jund Filastin"],
      chipsAr: ["بيلست المصرية", "بالاشْتو", "جند فلسطين"],
      ctaEn: "Trace the Timeline",
      ctaAr: "تصفّح الخط الزمني",
      accent: "#E8BE68",
    },
    {
      view: "books" as LitView,
      icon: BookOpen,
      titleEn: "Books, Novels & Classical PDFs",
      titleAr: "مكتبة الكتب والروايات والمخطوطات",
      descEn:
        "Read al-Muqaddasi's 985 CE Ahsan al-Taqasim (358 pp. PDF hosted locally!) right inside Al-Diwan, alongside 28 essential classical books, novels, diwans, and histories.",
      descAr:
        "تصفّح وحمّل كتاب «أحسن التقاسيم في معرفة الأقاليم» للمقدسي (358 صفحة PDF) مباشرة داخل التطبيق، مع 28 مرجعاً بين الكتب القديمة والروايات والدواوين والتاريخ.",
      chipsEn: ["Embedded PDF Reader", "Novels & Diwans", "Old Books"],
      chipsAr: ["عارض PDF مدمج", "روايات ودواوين", "كتب تراثية"],
      ctaEn: "Browse Library & PDF",
      ctaAr: "افتح المكتبة والكتب",
      accent: "#C89B54",
    },
  ];

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Banner */}
      <section className="diwan-card relative overflow-hidden rounded-3xl">
        <div className="relative min-h-[380px] sm:min-h-[440px] flex flex-col justify-end p-5 sm:p-8 lg:p-11">
          <Image
            src="/images/projects_backgrounds/palestine-in-literature.jpg"
            alt="Antique poetry books, unrolled parchment, olive branch, and crimson Tatreez bookmark on Jerusalem limestone"
            fill
            priority
            sizes="(max-width: 1440px) 100vw, 1440px"
            className="object-cover"
          />
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "linear-gradient(180deg, rgba(15,11,10,0.28) 0%, rgba(15,11,10,0.68) 48%, rgba(15,11,10,0.94) 100%)",
            }}
          />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#A8202A]/90 px-3 py-1 text-[11px] diwan-mono uppercase tracking-wider text-[#FFFDF9] border border-[#E8BE68]/45">
                  <Sparkles size={11} className="text-[#E8BE68]" />
                  {isAr ? "أرشيف أدبي وتاريخي تفاعلي" : "Interactive Literary & Documentary Archive"}
                </span>
              </div>

              <div>
                <p
                  lang="ar"
                  dir="rtl"
                  className="diwan-arabic text-2xl sm:text-3xl font-bold text-[#E8BE68] mb-1 text-start"
                >
                  الدِّيوان · فِلَسْطِين فِي الأَدَبِ وَالذَّاكِرَة
                </p>
                <h1 className="diwan-serif text-4xl sm:text-6xl font-bold text-[#FFFDF9] leading-[1.03]">
                  {isAr ? "فلسطين في الأدب" : "Palestine in Literature"}
                </h1>
              </div>

              <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-[#F5EFE6]/88">
                {isAr
                  ? "ملاذ أدبي وتوثيقي ثنائي اللغة يحتفي بشعر محمود درويش، وأقوال غسان كنفاني، وإرث رفعت العرعير، ويجمع أقدم المخطوطات التي ذكرت فلسطين منذ 1177 ق.م، وتاريخ تسميتها عبر العصور، والنسخة الكاملة من كتاب «أحسن التقاسيم» للمقدسي."
                  : "A bilingual sanctuary celebrating Mahmoud Darwish's poetry, Ghassan Kanafani's fiction & aphorisms, and Refaat Alareer's enduring legacy—paired with 3,200 years of ancient scrolls, the historical names timeline, and al-Muqaddasi's complete 985 CE manuscript PDF."}
              </p>

              {/* Quick Voice & PDF Launch Pills */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuthor("darwish")}
                  className="diwan-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Feather size={13} />
                  <span>{isAr ? "محمود درويش" : "Mahmoud Darwish"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuthor("kanafani")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8BE68]/45 bg-[#1A1412]/80 backdrop-blur-md px-4 py-2 text-xs font-semibold text-[#F5EFE6] cursor-pointer hover:border-[#E8BE68] transition-colors"
                >
                  <Quote size={13} className="text-[#E8BE68]" />
                  <span>{isAr ? "غسان كنفاني" : "Ghassan Kanafani"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuthor("alareer")}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#8AB070]/55 bg-[#1A1412]/80 backdrop-blur-md px-4 py-2 text-xs font-semibold text-[#F5EFE6] cursor-pointer hover:border-[#8AB070] transition-colors"
                >
                  <Sparkles size={13} className="text-[#8AB070]" />
                  <span>{isAr ? "رفعت العرعير" : "Refaat Alareer"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenPdf(143)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#E8BE68]/55 bg-[#E8BE68]/15 backdrop-blur-md px-4 py-2 text-xs font-semibold text-[#F5EFE6] cursor-pointer hover:bg-[#E8BE68]/25 transition-colors"
                >
                  <FileText size={13} className="text-[#E8BE68]" />
                  <span>{isAr ? "اقرأ أحسن التقاسيم (PDF)" : "Read Al-Muqaddasi PDF"}</span>
                </button>
              </div>
            </div>

            {/* Rotating Verse / Saying Spotlight Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-[#E8BE68]/30 bg-[#140F0E]/88 backdrop-blur-md p-5 shadow-xl space-y-3.5">
                <div className="diwan-no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1">
                  {spotlights.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSpotlightIdx(idx)}
                      className="shrink-0 rounded-full px-2.5 py-1 text-[10px] diwan-mono font-semibold cursor-pointer transition-colors border"
                      style={
                        idx === spotlightIdx
                          ? {
                              background: "rgba(168,32,42,0.85)",
                              borderColor: "rgba(232,190,104,0.5)",
                              color: "#FFFDF9",
                            }
                          : {
                              background: "rgba(255,255,255,0.04)",
                              borderColor: "rgba(255,255,255,0.12)",
                              color: "#C9B396",
                            }
                      }
                    >
                      {isAr ? s.labelAr : s.labelEn}
                    </button>
                  ))}
                </div>

                <blockquote
                  dir={isAr ? "rtl" : "ltr"}
                  className={
                    isAr
                      ? "diwan-ar-verse text-lg text-[#F5EFE6]"
                      : "diwan-serif text-lg sm:text-xl italic leading-relaxed text-[#F5EFE6]"
                  }
                >
                  “{isAr ? activeSpot.quoteAr : activeSpot.quoteEn}”
                </blockquote>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#E8BE68] truncate">
                      {isAr ? activeSpot.authorAr : activeSpot.authorEn}
                    </div>
                    <div className="text-[11px] text-[#C9B396] truncate">
                      {isAr ? activeSpot.workAr : activeSpot.workEn}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onCopyText(
                          `${isAr ? activeSpot.quoteAr : activeSpot.quoteEn}\n— ${isAr ? activeSpot.authorAr : activeSpot.authorEn}`,
                          activeSpot.id,
                        )
                      }
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 text-[#F5EFE6]/80 hover:border-[#E8BE68] cursor-pointer"
                      aria-label={isAr ? "نسخ الاقتباس" : "Copy quote"}
                    >
                      {copiedId === activeSpot.id ? <Check size={13} style={{ color: "var(--diwan-olive)" }} /> : <Copy size={13} />}
                    </button>
                    <button
                      type="button"
                      onClick={activeSpot.onRead}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#A8202A] px-3 text-[11px] font-semibold text-[#FFFDF9] hover:brightness-110 cursor-pointer"
                    >
                      <span>{isAr ? "المزيد" : "Read"}</span>
                      <ArrowRight size={12} className={isAr ? "rotate-180" : ""} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Heritage Metric Strip — clean gap-px grid works cleanly at 2x2 and 4x1 */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 gap-px border-t"
          style={{
            background: "var(--diwan-border)",
            borderColor: "var(--diwan-border)",
          }}
        >
          {stats.map((st) => (
            <div
              key={st.value}
              className="px-4 py-4 sm:px-6 text-center sm:text-start"
              style={{ background: "var(--diwan-surface-alt)" }}
            >
              <div className="diwan-serif text-2xl sm:text-3xl font-bold" style={{ color: "var(--diwan-crimson)" }}>
                {st.value}
              </div>
              <div className="text-xs font-semibold mt-0.5" style={{ color: "var(--diwan-ink)" }}>
                {isAr ? st.labelAr : st.labelEn}
              </div>
              <div className="text-[11px] diwan-mono mt-0.5" style={{ color: "var(--diwan-ink-muted)" }}>
                {isAr ? st.subAr : st.subEn}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="diwan-tatreez-rule" aria-hidden="true" />

      {/* 4 Main Module Launch Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {modules.map((mod) => {
          const Icon = mod.icon;
          const chips = isAr ? mod.chipsAr : mod.chipsEn;
          return (
            <article
              key={mod.view}
              className="diwan-card diwan-card-hover rounded-2xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        background: "var(--diwan-surface-alt)",
                        borderColor: "var(--diwan-border-strong)",
                        color: mod.accent,
                      }}
                    >
                      <Icon size={20} />
                    </span>
                    <div className="min-w-0">
                      <h2 className="diwan-serif text-2xl font-bold leading-tight" style={{ color: "var(--diwan-ink)" }}>
                        {isAr ? mod.titleAr : mod.titleEn}
                      </h2>
                      <p className="text-xs font-medium" style={{ color: "var(--diwan-gold)" }}>
                        {isAr ? mod.titleEn : mod.titleAr}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
                  {isAr ? mod.descAr : mod.descEn}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {chips.map((c) => (
                    <span
                      key={c}
                      className="rounded-full border px-2.5 py-0.5 text-[11px] diwan-mono"
                      style={{
                        background: "var(--diwan-surface-alt)",
                        borderColor: "var(--diwan-border)",
                        color: "var(--diwan-ink-muted)",
                      }}
                    >
                      {c}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t flex items-center justify-between" style={{ borderColor: "var(--diwan-border)" }}>
                <button
                  type="button"
                  onClick={() => onNavigateView(mod.view)}
                  className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer hover:gap-3 transition-all"
                  style={{ color: "var(--diwan-crimson)" }}
                >
                  <span>{isAr ? mod.ctaAr : mod.ctaEn}</span>
                  <ArrowRight size={15} className={isAr ? "rotate-180" : ""} />
                </button>
              </div>
            </article>
          );
        })}
      </section>

      {/* Featured Manuscript Spotlight: Ahsan al-Taqasim */}
      <section className="diwan-verse-card rounded-3xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] diwan-mono uppercase tracking-wider" style={{ background: "var(--diwan-gold-soft)", borderColor: "var(--diwan-border-strong)", color: "var(--diwan-gold)" }}>
            <FileText size={12} />
            {isAr ? "مخطوط مُستضاف بالكامل داخل الموقع" : "Hosted Full Classical Manuscript PDF"}
          </div>
          <h2 className="diwan-arabic text-3xl sm:text-4xl font-bold" style={{ color: "var(--diwan-ink)" }}>
            {MUQADDASI_PDF_META.titleAr}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: "var(--diwan-ink-soft)" }}>
            {isAr
              ? "أحد أعظم كتب الجغرافيا العربية في التاريخ، ألّفه شمس الدين المقدسي (ابن القدس) عام 985 م (375 هـ). تصفح الطبعة الكاملة (358 صفحة) مباشرة أو انتقل فوراً إلى وصف الرملة والقدس وغزة ويافا ونابلس."
              : "Composed in 985 CE by Jerusalem-born geographer Shams al-Din al-Muqaddasi. Browse all 358 pages inside our embedded PDF reader—or jump straight to his vivid eyewitness chapters on Ar-Ramla (p. 143), Jerusalem (p. 144), Al-Aqsa (p. 146), and Gaza, Jaffa & Nablus (p. 149)."}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onOpenPdf(143)}
            className="diwan-btn-primary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold cursor-pointer"
          >
            <FileText size={16} />
            <span>{isAr ? "افتح فصل فلسطين (ص 143)" : "Read Palestine Chapter (p. 143)"}</span>
          </button>
          <a
            href={MUQADDASI_PDF_META.pdfUrl}
            download={MUQADDASI_PDF_META.downloadFilename}
            className="diwan-btn-secondary inline-flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold"
          >
            <Download size={14} />
            <span>{isAr ? `تحميل PDF الكامل (${MUQADDASI_PDF_META.fileSizeLabel})` : `Download Full PDF (${MUQADDASI_PDF_META.fileSizeLabel})`}</span>
          </a>
        </div>
      </section>

      {/* Refaat Alareer Memorial Strip */}
      <section
        className="rounded-2xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          background: "var(--diwan-olive-soft)",
          borderColor: "rgba(138, 176, 112, 0.35)",
        }}
      >
        <div className="space-y-1">
          <div className="text-[11px] diwan-mono uppercase tracking-widest" style={{ color: "var(--diwan-olive)" }}>
            {isAr ? "تخليداً لذكرى الدكتور رفعت العرعير (1979–2023)" : "In Memory of Dr. Refaat Alareer (1979–2023)"}
          </div>
          <p className={isAr ? "diwan-arabic text-xl sm:text-2xl font-bold" : "diwan-serif text-xl sm:text-2xl italic font-semibold"} style={{ color: "var(--diwan-ink)" }}>
            {isAr
              ? "«إن كان لا بدّ لي أن أموت، فليبعث موتي أملاً، وليكن حكاية.»"
              : "“If I must die, let it bring hope, let it be a tale.”"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenAuthor("alareer")}
          className="diwan-btn-secondary shrink-0 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold cursor-pointer"
        >
          <span>{isAr ? "اقرأ القصيدة كاملة" : "Read Full Poem"}</span>
          <ArrowRight size={13} className={isAr ? "rotate-180" : ""} />
        </button>
      </section>
    </div>
  );
}
