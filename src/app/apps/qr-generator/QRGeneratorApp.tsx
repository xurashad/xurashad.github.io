"use client";

import { useState, useCallback, useRef, useMemo, useDeferredValue, useEffect } from "react";
import {
  Download,
  Share2,
  Sparkles,
  Loader2,
  Check,
  Wand2,
  Link,
  AlignLeft,
  Wifi,
  Mail,
  User,
  Upload,
  X,
  RefreshCw,
  MessageSquare,
  Phone,
  MapPin,
  Calendar,
  AlertTriangle,
  ShieldCheck,
  Palette,
  Eye,
  FileText,
} from "lucide-react";
import { QRCodeRenderer } from "./QRCodeRenderer";
import { LOGO_SVGS } from "./lib/logoPresets";
import {
  DEFAULT_CONFIG,
  STYLE_TEMPLATES,
  parseIntent,
  analyzeScannability,
  type QRConfig,
  type QRType,
} from "./lib/types";

// ── UTF-8 safe SVG to Base64 data URL (no deprecated escape/unescape) ───────
function svgStringToDataUrl(svgStr: string): string {
  const bytes = new TextEncoder().encode(svgStr);
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const slice = bytes.subarray(i, i + CHUNK);
    for (let j = 0; j < slice.length; j++) binary += String.fromCharCode(slice[j]);
  }
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}

// ── Small shared UI helpers ──────────────────────────────────────────────────
const inputCls =
  "w-full min-h-[42px] bg-foreground/[0.04] dark:bg-black/30 border border-foreground/15 dark:border-white/12 rounded-xl px-3.5 py-2 text-sm text-foreground/90 placeholder:text-foreground/35 focus:outline-none focus:border-quantum/50 focus:ring-2 focus:ring-quantum/15 transition-all";
const labelCls =
  "block text-[10px] font-mono text-foreground/50 uppercase tracking-widest mb-1.5";

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
}) {
  return (
    <label className="relative inline-flex items-center cursor-pointer shrink-0">
      <input
        type="checkbox"
        aria-label={label}
        className="sr-only peer"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <div className="w-11 h-6 bg-foreground/15 dark:bg-white/15 rounded-full peer-checked:bg-quantum/45 border border-foreground/15 dark:border-white/12 transition-all" />
      <div className="absolute left-1 top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-transform peer-checked:translate-x-5" />
    </label>
  );
}

function ColorSwatch({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) {
  return (
    <label className="flex flex-col gap-1 cursor-pointer">
      {label && <span className={labelCls}>{label}</span>}
      <div className="h-10 w-full rounded-xl border border-foreground/15 dark:border-white/12 overflow-hidden relative">
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="absolute -top-2 -left-2 w-[200%] h-[200%] cursor-pointer"
        />
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-mono text-white mix-blend-difference uppercase">
          {value}
        </div>
      </div>
    </label>
  );
}

function Pills<T extends string>({
  options,
  value,
  onChange,
  className = "",
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  className?: string;
}) {
  return (
    <div
      className={`flex bg-foreground/[0.04] dark:bg-black/25 p-1 gap-1 rounded-xl border border-foreground/12 dark:border-white/10 ${className}`}
    >
      {options.map((o) => (
        <button
          type="button"
          key={o}
          onClick={() => onChange(o)}
          className={`flex-1 min-h-[38px] py-1.5 text-xs rounded-lg capitalize transition-all ${
            value === o
              ? "bg-quantum/20 text-quantum font-semibold border border-quantum/30"
              : "text-foreground/55 hover:text-foreground border border-transparent"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-card p-4 sm:p-5 space-y-4">
      <h3 className="text-[11px] font-mono text-foreground/50 uppercase tracking-widest">
        {title}
      </h3>
      {children}
    </div>
  );
}

// ── Live Scannability & WCAG Contrast Meter ──────────────────────────────────
function ScannabilityMeter({ config }: { config: QRConfig }) {
  const report = useMemo(() => analyzeScannability(config), [config]);

  const badgeCls =
    report.grade === "Excellent"
      ? "bg-olive/15 border-olive/35 text-olive-600 dark:text-olive-400"
      : report.grade === "Good"
      ? "bg-quantum/15 border-quantum/35 text-quantum"
      : report.grade === "Caution"
      ? "bg-amber-500/15 border-amber-500/35 text-amber-600 dark:text-amber-400"
      : "bg-crimson/15 border-crimson/35 text-crimson";

  const barPct = Math.min(100, (report.minContrast / 12) * 100);
  const logoPctOfEC =
    report.ecCapacityPct > 0
      ? Math.min(100, (report.logoCoveragePct / report.ecCapacityPct) * 100)
      : 0;

  return (
    <div className="glass-card p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {report.grade === "Excellent" || report.grade === "Good" ? (
            <ShieldCheck size={15} className="text-olive-500 shrink-0" />
          ) : (
            <AlertTriangle size={15} className="text-amber-500 shrink-0" />
          )}
          <span className="text-[11px] font-mono uppercase tracking-widest text-foreground/60">
            Scannability &amp; WCAG
          </span>
        </div>
        <span className={`text-[11px] font-mono font-semibold px-2.5 py-0.5 rounded-full border ${badgeCls}`}>
          {report.grade}
        </span>
      </div>

      {/* Contrast Ratio bar */}
      <div className="space-y-1">
        <div className="flex justify-between text-[11px] font-mono text-foreground/65">
          <span>Min FG/BG Contrast</span>
          <span>
            {report.minContrast.toFixed(1)}:1{" "}
            <span className="text-foreground/45">
              ({report.minContrast >= 7 ? "AAA" : report.minContrast >= 4.5 ? "AA" : "Low"})
            </span>
          </span>
        </div>
        <div className="h-2 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              report.minContrast >= 7
                ? "bg-olive-500 dark:bg-olive-400"
                : report.minContrast >= 4.5
                ? "bg-quantum"
                : report.minContrast >= 3
                ? "bg-amber-500"
                : "bg-crimson"
            }`}
            style={{ width: `${barPct}%` }}
          />
        </div>
      </div>

      {/* Logo coverage vs EC level meter */}
      {config.logo && (
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] font-mono text-foreground/65">
            <span>Logo vs EC ({config.ecLevel}) budget</span>
            <span className={report.logoSafe ? "" : "text-crimson font-semibold"}>
              ~{report.logoCoveragePct.toFixed(0)}% / {report.ecCapacityPct}% max
            </span>
          </div>
          <div className="h-2 rounded-full bg-foreground/10 dark:bg-white/10 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                report.logoSafe ? "bg-quantum" : "bg-crimson"
              }`}
              style={{ width: `${logoPctOfEC}%` }}
            />
          </div>
        </div>
      )}

      {/* Warnings */}
      {report.warnings.length > 0 && (
        <ul className="space-y-1 pt-1 border-t border-foreground/8 dark:border-white/8">
          {report.warnings.map((w) => (
            <li key={w} className="text-[11px] text-amber-600 dark:text-amber-400 flex items-start gap-1.5">
              <AlertTriangle size={12} className="shrink-0 mt-0.5" />
              <span>{w}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Content tabs ──────────────────────────────────────────────────────────────
const CONTENT_TABS: {
  id: QRType;
  icon: React.FC<{ size?: number }>;
  label: string;
}[] = [
  { id: "URL",   icon: Link,          label: "URL" },
  { id: "TEXT",  icon: AlignLeft,     label: "Text" },
  { id: "WIFI",  icon: Wifi,          label: "WiFi" },
  { id: "EMAIL", icon: Mail,          label: "Email" },
  { id: "VCARD", icon: User,          label: "vCard" },
  { id: "SMS",   icon: MessageSquare, label: "SMS" },
  { id: "PHONE", icon: Phone,         label: "Phone" },
  { id: "GEO",   icon: MapPin,        label: "Geo" },
  { id: "EVENT", icon: Calendar,      label: "Event" },
];

function ContentPanel({
  config,
  update,
}: {
  config: QRConfig;
  update: (p: Partial<QRConfig>) => void;
}) {
  const type = config.type;
  const w = config.wifi;
  const e = config.email;
  const v = config.vCard;
  const s = config.sms;
  const g = config.geo;
  const ev = config.event;

  return (
    <div className="space-y-4">
      {/* Type tabs (scrollable on small viewports, full accessible labels) */}
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-5 xl:grid-cols-9 gap-1.5 p-1.5 glass rounded-2xl border border-foreground/10 dark:border-white/10">
        {CONTENT_TABS.map(({ id, icon: Icon, label }) => (
          <button
            type="button"
            key={id}
            onClick={() => update({ type: id })}
            aria-label={`${label} QR code`}
            title={label}
            aria-pressed={type === id}
            className={`flex items-center justify-center gap-1.5 min-h-[40px] px-2 rounded-xl text-xs font-medium transition-all ${
              type === id
                ? "bg-quantum/20 text-quantum border border-quantum/35"
                : "text-foreground/55 hover:text-foreground border border-transparent hover:bg-foreground/[0.04]"
            }`}
          >
            <Icon size={14} />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* Fields */}
      {type === "URL" && (
        <div>
          <label className={labelCls}>Website URL</label>
          <input
            type="url"
            value={config.url}
            onChange={(evnt) => update({ url: evnt.target.value })}
            placeholder="https://example.com"
            className={inputCls}
          />
        </div>
      )}

      {type === "TEXT" && (
        <div>
          <label className={labelCls}>Text Content</label>
          <textarea
            rows={4}
            value={config.text}
            onChange={(evnt) => update({ text: evnt.target.value })}
            placeholder="Enter your text here…"
            className={`${inputCls} resize-y`}
          />
        </div>
      )}

      {type === "WIFI" && (
        <div className="space-y-3.5">
          <div>
            <label className={labelCls}>Network Name (SSID)</label>
            <input
              type="text"
              value={w.ssid}
              onChange={(evnt) => update({ wifi: { ...w, ssid: evnt.target.value } })}
              placeholder="MyHomeWiFi"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Password</label>
            <input
              type="text"
              value={w.password}
              onChange={(evnt) => update({ wifi: { ...w, password: evnt.target.value } })}
              placeholder="Optional for open networks"
              className={inputCls}
            />
          </div>
          <div className="flex flex-wrap gap-4 items-end">
            <div className="flex-1 min-w-[160px]">
              <label className={labelCls}>Encryption</label>
              <select
                value={w.encryption}
                onChange={(evnt) =>
                  update({
                    wifi: {
                      ...w,
                      encryption: evnt.target.value as "WPA" | "WEP" | "nopass",
                    },
                  })
                }
                className={inputCls}
              >
                <option value="WPA" className="bg-background text-foreground">WPA/WPA2/WPA3</option>
                <option value="WEP" className="bg-background text-foreground">WEP</option>
                <option value="nopass" className="bg-background text-foreground">No Password</option>
              </select>
            </div>
            <div className="flex items-center gap-2 pb-2 text-sm text-foreground/65">
              <Toggle
                checked={w.hidden}
                onChange={(val) => update({ wifi: { ...w, hidden: val } })}
                label="Hidden network"
              />
              <span>Hidden</span>
            </div>
          </div>
        </div>
      )}

      {type === "EMAIL" && (
        <div className="space-y-3.5">
          <div>
            <label className={labelCls}>Email Address</label>
            <input
              type="email"
              value={e.address}
              onChange={(evnt) => update({ email: { ...e, address: evnt.target.value } })}
              placeholder="hello@example.com"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Subject</label>
            <input
              type="text"
              value={e.subject}
              onChange={(evnt) => update({ email: { ...e, subject: evnt.target.value } })}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Body</label>
            <textarea
              rows={3}
              value={e.body}
              onChange={(evnt) => update({ email: { ...e, body: evnt.target.value } })}
              className={`${inputCls} resize-y`}
            />
          </div>
        </div>
      )}

      {type === "VCARD" && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>First Name</label>
              <input
                type="text"
                value={v.firstName}
                onChange={(evnt) => update({ vCard: { ...v, firstName: evnt.target.value } })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Last Name</label>
              <input
                type="text"
                value={v.lastName}
                onChange={(evnt) => update({ vCard: { ...v, lastName: evnt.target.value } })}
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Phone</label>
              <input
                type="tel"
                value={v.phone}
                onChange={(evnt) => update({ vCard: { ...v, phone: evnt.target.value } })}
                placeholder="+1 555 0100"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={v.email}
                onChange={(evnt) => update({ vCard: { ...v, email: evnt.target.value } })}
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Organisation</label>
              <input
                type="text"
                value={v.organization}
                onChange={(evnt) =>
                  update({ vCard: { ...v, organization: evnt.target.value } })
                }
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Website URL</label>
              <input
                type="url"
                value={v.url}
                onChange={(evnt) => update({ vCard: { ...v, url: evnt.target.value } })}
                placeholder="https://example.com"
                className={inputCls}
              />
            </div>
          </div>
        </div>
      )}

      {type === "SMS" && (
        <div className="space-y-3.5">
          <div>
            <label className={labelCls}>Phone Number</label>
            <input
              type="tel"
              value={s.phone}
              onChange={(evnt) => update({ sms: { ...s, phone: evnt.target.value } })}
              placeholder="+1 555 0199"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Message</label>
            <textarea
              rows={3}
              value={s.message}
              onChange={(evnt) => update({ sms: { ...s, message: evnt.target.value } })}
              placeholder="Hi! Scanning from your QR code."
              className={`${inputCls} resize-y`}
            />
          </div>
        </div>
      )}

      {type === "PHONE" && (
        <div>
          <label className={labelCls}>Phone Number (tel:)</label>
          <input
            type="tel"
            value={config.phone}
            onChange={(evnt) => update({ phone: evnt.target.value })}
            placeholder="+1 555 0100"
            className={inputCls}
          />
        </div>
      )}

      {type === "GEO" && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Latitude</label>
              <input
                type="text"
                inputMode="decimal"
                value={g.lat}
                onChange={(evnt) => update({ geo: { ...g, lat: evnt.target.value } })}
                placeholder="37.7749"
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>Longitude</label>
              <input
                type="text"
                inputMode="decimal"
                value={g.lng}
                onChange={(evnt) => update({ geo: { ...g, lng: evnt.target.value } })}
                placeholder="-122.4194"
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Location Label (optional)</label>
            <input
              type="text"
              value={g.label}
              onChange={(evnt) => update({ geo: { ...g, label: evnt.target.value } })}
              placeholder="San Francisco"
              className={inputCls}
            />
          </div>
        </div>
      )}

      {type === "EVENT" && (
        <div className="space-y-3.5">
          <div>
            <label className={labelCls}>Event Title</label>
            <input
              type="text"
              value={ev.title}
              onChange={(evnt) => update({ event: { ...ev, title: evnt.target.value } })}
              placeholder="Product Launch Keynote"
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Location</label>
            <input
              type="text"
              value={ev.location}
              onChange={(evnt) => update({ event: { ...ev, location: evnt.target.value } })}
              placeholder="Main Auditorium / Zoom link"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Start Date &amp; Time</label>
              <input
                type="datetime-local"
                value={ev.start}
                onChange={(evnt) => update({ event: { ...ev, start: evnt.target.value } })}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls}>End Date &amp; Time</label>
              <input
                type="datetime-local"
                value={ev.end}
                onChange={(evnt) => update({ event: { ...ev, end: evnt.target.value } })}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <label className={labelCls}>Description</label>
            <textarea
              rows={2}
              value={ev.description}
              onChange={(evnt) =>
                update({ event: { ...ev, description: evnt.target.value } })
              }
              className={`${inputCls} resize-y`}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export function QRGeneratorApp() {
  const [config, setConfig] = useState<QRConfig>(DEFAULT_CONFIG);
  const deferredConfig = useDeferredValue(config);

  const [magicInput, setMagicInput] = useState("");
  const [magicLoading, setMagicLoading] = useState(false);
  const [shared, setShared] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [mobileView, setMobileView] = useState<"customize" | "preview">("customize");
  const [toast, setToast] = useState<string | null>(null);

  const desktopSvgRef = useRef<SVGSVGElement | null>(null);
  const mobileSvgRef = useRef<SVGSVGElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const update = useCallback((patch: Partial<QRConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const getActiveSvg = useCallback((): SVGSVGElement | null => {
    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
      return desktopSvgRef.current ?? mobileSvgRef.current;
    }
    return mobileSvgRef.current ?? desktopSvgRef.current;
  }, []);

  const handleMagic = async () => {
    if (!magicInput.trim()) return;
    setMagicLoading(true);
    await new Promise((r) => setTimeout(r, 220));
    const parsed = parseIntent(magicInput);
    const { summary, ...patch } = parsed;
    update(patch);
    setMagicInput("");
    setMagicLoading(false);
    showToast(`Detected: ${summary}`);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      update({
        logo: reader.result as string,
        ecLevel: "H",
        logoBackgroundColor: "#ffffff",
      });
      showToast("Logo applied (EC raised to H)");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handlePresetLogo = (name: string, svgString: string) => {
    update({
      logo: svgStringToDataUrl(svgString),
      ecLevel: "H",
      logoBackgroundColor: "#ffffff",
    });
    showToast(`Applied ${name} logo`);
  };

  const downloadQR = async (format: "svg" | "png" | "jpeg" | "pdf") => {
    if (format === "pdf") {
      setExportingPdf(true);
      try {
        const { exportQRVectorPDF } = await import("./lib/exportPdf");
        await exportQRVectorPDF(config);
        showToast("Exported vector PDF");
      } catch {
        showToast("PDF export failed — check QR content");
      } finally {
        setExportingPdf(false);
      }
      return;
    }

    const svg = getActiveSvg();
    if (!svg) {
      showToast("No QR preview available to export");
      return;
    }
    const ser = new XMLSerializer();
    const svgStr = ser.serializeToString(svg);

    if (format === "svg") {
      const blob = new Blob([svgStr], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `qrcode-${config.type.toLowerCase()}.svg`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast("Saved vector SVG");
      return;
    }

    const img = new Image();
    img.onload = () => {
      const scale = 4;
      const baseW = Number(svg.getAttribute("width")) || 300;
      const baseH = Number(svg.getAttribute("height")) || 300;
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(baseW * scale);
      canvas.height = Math.round(baseH * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      if (format === "jpeg" && config.transparentBg) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const a = document.createElement("a");
      a.download = `qrcode-${config.type.toLowerCase()}.${format === "jpeg" ? "jpg" : "png"}`;
      a.href = canvas.toDataURL(`image/${format}`, 0.95);
      a.click();
      showToast(`Saved ${format.toUpperCase()}`);
    };
    img.src = svgStringToDataUrl(svgStr);
  };

  const shareQR = async () => {
    const svg = getActiveSvg();
    if (!svg) return;
    setShared(false);
    const ser = new XMLSerializer();
    const img = new Image();
    img.src = svgStringToDataUrl(ser.serializeToString(svg));
    try {
      await new Promise((res, rej) => {
        img.onload = res;
        img.onerror = rej;
      });
    } catch {
      showToast("Could not prepare image for sharing");
      return;
    }
    const baseW = Number(svg.getAttribute("width")) || 300;
    const baseH = Number(svg.getAttribute("height")) || 300;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(baseW * 4);
    canvas.height = Math.round(baseH * 4);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File([blob], "qrcode.png", { type: "image/png" });
      try {
        if (navigator.share && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ title: "QR Code", files: [file] });
        } else {
          await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
        }
        setShared(true);
        showToast("QR image ready!");
        setTimeout(() => setShared(false), 2200);
      } catch {
        showToast("Share cancelled");
      }
    }, "image/png");
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Non-blocking Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-4 z-50 px-3.5 py-2 rounded-xl bg-foreground text-background text-xs font-medium shadow-lg flex items-center gap-2 pointer-events-none"
        >
          <Check size={13} />
          {toast}
        </div>
      )}

      {/* ── Mobile Sticky Compact Mini-Preview + Customize/Preview Tabs (< lg) ── */}
      <div className="lg:hidden sticky top-[44px] z-30 -mx-3 sm:-mx-5 px-3 sm:px-5 py-2.5 bg-background/90 backdrop-blur-md border-b border-foreground/10 dark:border-white/10 space-y-2.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileView("preview")}
            aria-label="Open full QR preview"
            className="w-12 h-12 rounded-xl overflow-hidden border border-foreground/15 dark:border-white/15 bg-white shrink-0 flex items-center justify-center p-0.5"
          >
            <QRCodeRenderer config={deferredConfig} size={44} />
          </button>
          <div className="flex-1 flex p-1 gap-1 rounded-xl bg-foreground/[0.05] dark:bg-black/30 border border-foreground/12 dark:border-white/10">
            <button
              type="button"
              onClick={() => setMobileView("customize")}
              className={`flex-1 flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg text-xs font-semibold transition-all ${
                mobileView === "customize"
                  ? "bg-quantum/20 text-quantum border border-quantum/35"
                  : "text-foreground/60 border border-transparent"
              }`}
            >
              <Palette size={14} /> Customize
            </button>
            <button
              type="button"
              onClick={() => setMobileView("preview")}
              className={`flex-1 flex items-center justify-center gap-1.5 min-h-[40px] rounded-lg text-xs font-semibold transition-all ${
                mobileView === "preview"
                  ? "bg-quantum/20 text-quantum border border-quantum/35"
                  : "text-foreground/60 border border-transparent"
              }`}
            >
              <Eye size={14} /> Preview &amp; Export
            </button>
          </div>
        </div>
      </div>

      {/* ── Main Grid ── */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* ── LEFT COLUMN: Controls ── */}
        <div
          className={`lg:col-span-7 space-y-5 min-w-0 ${
            mobileView === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {/* Smart Detect */}
          <div className="glass-card p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2 justify-between">
              <div className="flex items-center gap-2">
                <Wand2 size={15} className="text-quantum" />
                <span className="text-sm font-semibold text-foreground/85">Smart detect</span>
              </div>
              <span className="text-[11px] font-mono text-foreground/45">
                URL, email, WiFi, phone, geo, SMS
              </span>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={magicInput}
                onChange={(e) => setMagicInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleMagic()}
                placeholder='e.g. "WiFi: Starship password cosmos" or 37.77,-122.42'
                className={`${inputCls} flex-1 min-w-0`}
              />
              <button
                type="button"
                onClick={handleMagic}
                disabled={magicLoading || !magicInput.trim()}
                className="flex items-center gap-1.5 min-h-[42px] px-4 rounded-xl bg-quantum/15 border border-quantum/35 text-quantum text-sm font-semibold hover:bg-quantum/25 transition-all disabled:opacity-35 shrink-0"
              >
                {magicLoading ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Sparkles size={15} />
                )}
                Auto
              </button>
            </div>
          </div>

          {/* Curated Style Templates */}
          <Section title="One-click style templates">
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {STYLE_TEMPLATES.map((tpl) => (
                <button
                  type="button"
                  key={tpl.id}
                  onClick={() => {
                    update(tpl.patch);
                    showToast(`Applied ${tpl.name} theme`);
                  }}
                  className="shrink-0 flex items-center gap-2 min-h-[42px] px-3 py-1.5 rounded-xl border border-foreground/12 dark:border-white/12 bg-foreground/[0.03] dark:bg-white/[0.03] hover:border-quantum/40 hover:bg-quantum/5 transition-all"
                >
                  <span
                    className="w-5 h-5 rounded-full border border-white/25 shadow-sm shrink-0"
                    style={{ background: tpl.swatch }}
                  />
                  <span className="text-xs font-medium text-foreground/80 whitespace-nowrap">
                    {tpl.name}
                  </span>
                </button>
              ))}
            </div>
          </Section>

          {/* Content */}
          <Section title="Content">
            <ContentPanel config={config} update={update} />
          </Section>

          {/* Colours & Dots */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Section title="Colours & gradient">
              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground/70">Gradient</span>
                <Toggle
                  checked={config.useGradient}
                  onChange={(v) => update({ useGradient: v })}
                  label="Use gradient"
                />
              </div>

              {config.useGradient ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <ColorSwatch
                      value={config.gradientStart}
                      onChange={(v) => update({ gradientStart: v })}
                      label="Start"
                    />
                    <ColorSwatch
                      value={config.gradientEnd}
                      onChange={(v) => update({ gradientEnd: v })}
                      label="End"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Direction</label>
                    <Pills
                      options={["diagonal", "vertical", "horizontal"]}
                      value={config.gradientDirection}
                      onChange={(v) => update({ gradientDirection: v })}
                    />
                  </div>
                </div>
              ) : (
                <ColorSwatch
                  value={config.fgColor}
                  onChange={(v) => update({ fgColor: v })}
                  label="Foreground"
                />
              )}

              {/* Single Background swatch (removed duplicate!) */}
              <ColorSwatch
                value={config.bgColor}
                onChange={(v) => update({ bgColor: v })}
                label="Background"
              />

              <div className="flex items-center justify-between">
                <span className="text-sm text-foreground/70">Transparent Background</span>
                <Toggle
                  checked={config.transparentBg}
                  onChange={(v) => update({ transparentBg: v })}
                  label="Transparent background"
                />
              </div>
            </Section>

            <Section title="Dots & eyes">
              <div>
                <label className={labelCls}>Dot style</label>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {(
                    ["square", "dot", "rounded", "diamond", "star", "classy", "heart"] as const
                  ).map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => update({ pixelStyle: s })}
                      className={`min-h-[40px] px-1 text-[11px] rounded-lg capitalize border transition-all ${
                        config.pixelStyle === s
                          ? "bg-quantum/20 border-quantum/40 text-quantum font-semibold"
                          : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:border-quantum/30"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Eye frame</label>
                  <div className="space-y-1">
                    {(["square", "circle", "rounded", "extra-rounded"] as const).map((s) => (
                      <button
                        type="button"
                        key={s}
                        onClick={() => update({ markerStyle: s })}
                        className={`w-full min-h-[40px] text-left px-2.5 text-xs rounded-lg capitalize flex items-center justify-between transition-all ${
                          config.markerStyle === s
                            ? "bg-quantum/15 text-quantum font-semibold border border-quantum/30"
                            : "text-foreground/60 hover:bg-foreground/[0.05] border border-transparent"
                        }`}
                      >
                        <span>{s}</span>
                        {config.markerStyle === s && (
                          <span className="w-1.5 h-1.5 rounded-full bg-quantum shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Eye centre</label>
                  <div className="space-y-1">
                    {(["square", "circle", "rounded", "diamond", "star", "heart"] as const).map(
                      (s) => (
                        <button
                          type="button"
                          key={s}
                          onClick={() => update({ markerInnerShape: s })}
                          className={`w-full min-h-[40px] text-left px-2.5 text-xs rounded-lg capitalize flex items-center justify-between transition-all ${
                            config.markerInnerShape === s
                              ? "bg-quantum/15 text-quantum font-semibold border border-quantum/30"
                              : "text-foreground/60 hover:bg-foreground/[0.05] border border-transparent"
                          }`}
                        >
                          <span>{s}</span>
                          {config.markerInnerShape === s && (
                            <span className="w-1.5 h-1.5 rounded-full bg-quantum shrink-0" />
                          )}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className={labelCls}>Eye colours</label>
                <div className="grid grid-cols-3 gap-2 items-end">
                  <ColorSwatch
                    value={config.markerBorderColor || config.fgColor}
                    onChange={(v) => update({ markerBorderColor: v })}
                    label="Frame"
                  />
                  <ColorSwatch
                    value={config.markerCenterColor || config.fgColor}
                    onChange={(v) => update({ markerCenterColor: v })}
                    label="Centre"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      update({ markerBorderColor: undefined, markerCenterColor: undefined })
                    }
                    className="h-10 px-2 text-xs border border-foreground/12 dark:border-white/12 rounded-xl bg-foreground/[0.04] dark:bg-white/[0.04] hover:bg-foreground/[0.08] text-foreground/65 transition-colors flex items-center justify-center gap-1"
                  >
                    <RefreshCw size={12} /> Reset
                  </button>
                </div>
              </div>
            </Section>
          </div>

          {/* Frame & Fine tuning */}
          <div className="grid sm:grid-cols-2 gap-4">
            <Section title="Frame">
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    "none",
                    "simple",
                    "rounded",
                    "bracket",
                    "banner-bottom",
                    "banner-top",
                    "polaroid",
                  ] as const
                ).map((f) => (
                  <button
                    type="button"
                    key={f}
                    onClick={() => update({ frameStyle: f })}
                    className={`min-h-[40px] px-1 text-[11px] rounded-lg border capitalize transition-all ${
                      config.frameStyle === f
                        ? "bg-quantum/20 border-quantum/35 text-quantum font-semibold"
                        : "border-foreground/12 dark:border-white/10 text-foreground/60 hover:border-quantum/30"
                    }`}
                  >
                    {f === "none"
                      ? "None"
                      : f === "banner-bottom"
                      ? "Btm bar"
                      : f === "banner-top"
                      ? "Top bar"
                      : f}
                  </button>
                ))}
              </div>
              {config.frameStyle !== "none" && (
                <div className="space-y-3 pt-3 border-t border-foreground/10 dark:border-white/10">
                  {["banner-bottom", "banner-top", "polaroid"].includes(config.frameStyle) && (
                    <div>
                      <label className={labelCls}>Label text</label>
                      <input
                        type="text"
                        value={config.frameText}
                        onChange={(e) => update({ frameText: e.target.value })}
                        className={inputCls}
                        placeholder="SCAN ME"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <ColorSwatch
                      value={config.frameColor}
                      onChange={(v) => update({ frameColor: v })}
                      label="Frame colour"
                    />
                    {["banner-bottom", "banner-top", "polaroid"].includes(config.frameStyle) && (
                      <ColorSwatch
                        value={config.frameTextColor}
                        onChange={(v) => update({ frameTextColor: v })}
                        label="Text colour"
                      />
                    )}
                  </div>
                </div>
              )}
            </Section>

            <Section title="Fine tuning">
              <div>
                <div className="flex justify-between mb-1.5">
                  <label className={labelCls}>Quiet Zone Margin</label>
                  <span className="text-[11px] font-mono text-foreground/55">
                    {config.margin} modules
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={config.margin}
                  onChange={(e) => update({ margin: parseInt(e.target.value, 10) })}
                  className="w-full h-2 accent-cyan-500 cursor-pointer"
                  aria-label="Quiet zone margin"
                />
              </div>

              <div>
                <label className={labelCls}>Error correction</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(["L", "M", "Q", "H"] as const).map((lvl) => (
                    <button
                      type="button"
                      key={lvl}
                      onClick={() => update({ ecLevel: lvl })}
                      className={`min-h-[42px] text-xs rounded-lg font-mono font-bold border transition-all ${
                        config.ecLevel === lvl
                          ? "bg-olive/20 border-olive/45 text-olive-600 dark:text-olive-400"
                          : "border-foreground/12 dark:border-white/10 text-foreground/55 hover:border-quantum/30"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-foreground/45 mt-1.5">
                  L 7% · M 15% · Q 25% · H 30% damage recovery.
                </p>
              </div>
            </Section>
          </div>

          {/* Logo */}
          <Section title="Logo overlay">
            {!config.logo ? (
              <div className="space-y-4">
                <label className="flex flex-col items-center justify-center w-full h-24 border border-dashed border-foreground/20 dark:border-white/15 rounded-2xl cursor-pointer hover:bg-foreground/[0.03] hover:border-quantum/40 transition-all">
                  <Upload size={20} className="text-foreground/40 mb-1.5" />
                  <p className="text-xs text-foreground/55">Upload custom logo (auto EC: H)</p>
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={handleLogoUpload}
                  />
                </label>
                <div>
                  <label className={labelCls}>Quick presets</label>
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {Object.entries(LOGO_SVGS).map(([name, svg]) => (
                      <button
                        type="button"
                        key={name}
                        onClick={() => handlePresetLogo(name, svg)}
                        title={name}
                        aria-label={`Apply ${name} logo`}
                        className="min-h-[44px] rounded-xl bg-foreground/[0.04] dark:bg-white/[0.06] hover:bg-quantum/10 border border-foreground/12 dark:border-white/10 hover:border-quantum/35 transition-all flex items-center justify-center"
                      >
                        <div
                          className="w-5 h-5"
                          dangerouslySetInnerHTML={{ __html: svg }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={config.logo}
                      alt="Selected QR logo"
                      className="h-10 w-10 object-contain rounded-lg border border-foreground/10 p-0.5 bg-white"
                    />
                    <span className="text-xs text-foreground/65 truncate">
                      Logo active (EC: {config.ecLevel})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => update({ logo: undefined })}
                    className="flex items-center gap-1 min-h-[38px] px-3 text-xs text-crimson bg-crimson/10 border border-crimson/25 hover:bg-crimson/20 rounded-lg transition-colors shrink-0"
                  >
                    <X size={13} /> Remove
                  </button>
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <label className={labelCls}>Logo size</label>
                    <span className="text-[11px] font-mono text-foreground/55">
                      {Math.round(config.logoSize * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.1"
                    max="0.38"
                    step="0.01"
                    value={config.logoSize}
                    onChange={(e) => update({ logoSize: parseFloat(e.target.value) })}
                    className="w-full h-2 accent-cyan-500 cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between mb-1">
                    <label className={labelCls}>Logo padding</label>
                    <span className="text-[11px] font-mono text-foreground/55">
                      {config.logoPadding} mod
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="4"
                    step="1"
                    value={config.logoPadding}
                    onChange={(e) => update({ logoPadding: parseInt(e.target.value, 10) })}
                    className="w-full h-2 accent-cyan-500 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-foreground/70">White backing box</span>
                  <Toggle
                    checked={!!config.logoBackgroundColor}
                    onChange={(v) =>
                      update({ logoBackgroundColor: v ? "#ffffff" : undefined })
                    }
                    label="Logo backing box"
                  />
                </div>
              </div>
            )}
          </Section>
        </div>

        {/* ── RIGHT COLUMN: Live Preview, Scannability Meter, & Export ── */}
        <div
          className={`lg:col-span-5 min-w-0 ${
            mobileView === "customize" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="lg:sticky lg:top-16 space-y-4">
            <div className="glass-card p-4 sm:p-6 flex flex-col items-center gap-4">
              <div className="w-full flex items-center justify-between">
                <h3 className="text-[11px] font-mono text-foreground/50 uppercase tracking-widest">
                  Live Preview
                </h3>
                <span className="text-[11px] font-mono text-foreground/45">
                  {config.type} · EC:{config.ecLevel} · margin:{config.margin}
                </span>
              </div>

              <div className="w-full flex justify-center">
                <div className="w-full max-w-[300px] rounded-2xl overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.22)] border border-foreground/10 dark:border-white/10">
                  <div className="hidden lg:block">
                    <QRCodeRenderer
                      config={deferredConfig}
                      size={300}
                      svgRef={desktopSvgRef}
                    />
                  </div>
                  <div className="block lg:hidden">
                    <QRCodeRenderer
                      config={deferredConfig}
                      size={300}
                      svgRef={mobileSvgRef}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Live Scannability & WCAG Contrast Meter */}
            <ScannabilityMeter config={deferredConfig} />

            {/* Export buttons */}
            <div className="glass-card p-4 space-y-3">
              <h3 className="text-[11px] font-mono text-foreground/50 uppercase tracking-widest">
                Export
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(["svg", "png", "jpeg", "pdf"] as const).map((fmt) => (
                  <button
                    type="button"
                    key={fmt}
                    disabled={fmt === "pdf" && exportingPdf}
                    onClick={() => downloadQR(fmt)}
                    className="flex flex-col items-center justify-center gap-1 min-h-[56px] py-2.5 rounded-xl border border-foreground/12 dark:border-white/10 bg-foreground/[0.03] dark:bg-white/[0.04] hover:border-quantum/40 hover:bg-quantum/10 transition-all group disabled:opacity-45"
                  >
                    {fmt === "pdf" ? (
                      exportingPdf ? (
                        <Loader2 size={15} className="animate-spin text-quantum" />
                      ) : (
                        <FileText
                          size={15}
                          className="text-foreground/50 group-hover:text-quantum transition-colors"
                        />
                      )
                    ) : (
                      <Download
                        size={15}
                        className="text-foreground/50 group-hover:text-quantum transition-colors"
                      />
                    )}
                    <span className="text-[11px] font-mono text-foreground/65 group-hover:text-quantum uppercase font-semibold">
                      {fmt}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={shareQR}
                className={`w-full flex items-center justify-center gap-2 min-h-[44px] py-2.5 rounded-xl border text-sm font-semibold transition-all ${
                  shared
                    ? "border-olive/35 bg-olive/15 text-olive-600 dark:text-olive-400"
                    : "border-foreground/15 dark:border-white/12 bg-foreground/[0.04] dark:bg-white/[0.05] text-foreground/75 hover:border-quantum/35 hover:bg-quantum/10 hover:text-quantum"
                }`}
              >
                {shared ? (
                  <>
                    <Check size={15} /> Copied / Shared!
                  </>
                ) : (
                  <>
                    <Share2 size={15} /> Share / Copy PNG
                  </>
                )}
              </button>
            </div>

            <p className="text-center text-[11px] font-mono text-foreground/35">
              100% client-side — QR codes &amp; vector PDFs never leave your browser.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
