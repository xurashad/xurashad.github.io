/**
 * Shared types and 30-tool registry for the PDF & Image Toolkit.
 */

export type ToolCategory =
  | "organize"
  | "optimize"
  | "convert-to"
  | "convert-from"
  | "edit"
  | "security";

export type ToolId =
  | "select"
  // Organize PDF (6)
  | "merge-pdf"
  | "split-pdf"
  | "remove-pages"
  | "extract-pages"
  | "organize-pdf"
  | "scan-to-pdf"
  // Optimize PDF (3)
  | "compress-pdf"
  | "repair-pdf"
  | "ocr-pdf"
  // Convert to PDF (5)
  | "jpg-to-pdf"
  | "word-to-pdf"
  | "powerpoint-to-pdf"
  | "excel-to-pdf"
  | "html-to-pdf"
  // Convert from PDF (5)
  | "pdf-to-jpg"
  | "pdf-to-word"
  | "pdf-to-powerpoint"
  | "pdf-to-excel"
  | "pdf-to-pdfa"
  // Edit PDF (6)
  | "rotate-pdf"
  | "add-page-numbers"
  | "add-watermark"
  | "crop-pdf"
  | "edit-pdf"
  | "pdf-forms"
  // PDF Security (5)
  | "unlock-pdf"
  | "protect-pdf"
  | "sign-pdf"
  | "redact-pdf"
  | "compare-pdf";

export type AppMode = ToolId;
export type StatusPhase = "idle" | "loading" | "loaded" | "processing" | "error";
export type ImageFormat = "jpeg" | "png" | "webp";
export type PageSize = "fit" | "a4" | "letter" | "legal";
export type Orientation = "portrait" | "landscape" | "auto";
export type MarginSize = "none" | "small" | "big";

export interface CategoryMeta {
  id: ToolCategory;
  label: string;
  tagline: string;
  iconBg: string;
  iconText: string;
  iconBorder: string;
  cardHoverBorder: string;
  badgeCls: string;
  activeTabCls: string;
}

export const CATEGORY_ORDER: ToolCategory[] = [
  "organize",
  "optimize",
  "convert-to",
  "convert-from",
  "edit",
  "security",
];

export const CATEGORY_META: Record<ToolCategory, CategoryMeta> = {
  organize: {
    id: "organize",
    label: "Organize PDF",
    tagline: "Merge, split, extract, remove, reorder, and scan documents.",
    iconBg: "bg-quantum/12",
    iconText: "text-quantum",
    iconBorder: "border-quantum/25",
    cardHoverBorder: "hover:border-quantum/45 hover:shadow-[0_0_24px_rgba(0,195,245,0.14)]",
    badgeCls: "bg-quantum/10 text-quantum border-quantum/25",
    activeTabCls: "bg-quantum/15 text-quantum border-quantum/40 shadow-[0_0_16px_rgba(0,195,245,0.16)]",
  },
  optimize: {
    id: "optimize",
    label: "Optimize PDF",
    tagline: "Compress file size, repair corrupt PDFs, and run OCR text recognition.",
    iconBg: "bg-olive/12",
    iconText: "text-olive-500 dark:text-olive-400",
    iconBorder: "border-olive/25",
    cardHoverBorder: "hover:border-olive/45 hover:shadow-[0_0_24px_rgba(107,143,39,0.14)]",
    badgeCls: "bg-olive/10 text-olive-600 dark:text-olive-400 border-olive/25",
    activeTabCls: "bg-olive/15 text-olive-600 dark:text-olive-400 border-olive/40 shadow-[0_0_16px_rgba(107,143,39,0.16)]",
  },
  "convert-to": {
    id: "convert-to",
    label: "Convert to PDF",
    tagline: "Convert images, Word, PowerPoint, Excel, and HTML into PDFs.",
    iconBg: "bg-amber-500/12",
    iconText: "text-amber-600 dark:text-solar-300",
    iconBorder: "border-amber-500/25",
    cardHoverBorder: "hover:border-amber-500/45 hover:shadow-[0_0_24px_rgba(245,158,11,0.14)]",
    badgeCls: "bg-amber-500/10 text-amber-600 dark:text-solar-300 border-amber-500/25",
    activeTabCls: "bg-amber-500/15 text-amber-600 dark:text-solar-300 border-amber-500/40 shadow-[0_0_16px_rgba(245,158,11,0.16)]",
  },
  "convert-from": {
    id: "convert-from",
    label: "Convert from PDF",
    tagline: "Export PDFs to JPG, Word, PowerPoint, Excel, or ISO PDF/A.",
    iconBg: "bg-nebula/12",
    iconText: "text-nebula-600 dark:text-nebula-300",
    iconBorder: "border-nebula/25",
    cardHoverBorder: "hover:border-nebula/45 hover:shadow-[0_0_24px_rgba(147,51,234,0.14)]",
    badgeCls: "bg-nebula/10 text-nebula-600 dark:text-nebula-300 border-nebula/25",
    activeTabCls: "bg-nebula/15 text-nebula-600 dark:text-nebula-300 border-nebula/40 shadow-[0_0_16px_rgba(147,51,234,0.16)]",
  },
  edit: {
    id: "edit",
    label: "Edit PDF",
    tagline: "Rotate, number pages, watermark, crop, annotate, and build forms.",
    iconBg: "bg-aurora/12",
    iconText: "text-aurora-600 dark:text-aurora-300",
    iconBorder: "border-aurora/25",
    cardHoverBorder: "hover:border-aurora/45 hover:shadow-[0_0_24px_rgba(99,102,241,0.14)]",
    badgeCls: "bg-aurora/10 text-aurora-600 dark:text-aurora-300 border-aurora/25",
    activeTabCls: "bg-aurora/15 text-aurora-600 dark:text-aurora-300 border-aurora/40 shadow-[0_0_16px_rgba(99,102,241,0.16)]",
  },
  security: {
    id: "security",
    label: "PDF Security",
    tagline: "Unlock, encrypt, sign, permanently redact, and compare PDFs.",
    iconBg: "bg-crimson/12",
    iconText: "text-crimson",
    iconBorder: "border-crimson/25",
    cardHoverBorder: "hover:border-crimson/45 hover:shadow-[0_0_24px_rgba(220,20,60,0.14)]",
    badgeCls: "bg-crimson/10 text-crimson border-crimson/25",
    activeTabCls: "bg-crimson/15 text-crimson border-crimson/40 shadow-[0_0_16px_rgba(220,20,60,0.16)]",
  },
};

export interface ToolDefinition {
  id: Exclude<ToolId, "select">;
  title: string;
  shortTitle: string;
  description: string;
  category: ToolCategory;
  badge?: string;
  keywords: string[];
  acceptsPdfHandoff: boolean;
}

export const TOOL_REGISTRY: ToolDefinition[] = [
  // ── Organize PDF (6) ─────────────────────────────────────────────────────
  {
    id: "merge-pdf",
    title: "Merge PDF",
    shortTitle: "Merge",
    description: "Combine multiple PDFs in the exact order you want.",
    category: "organize",
    keywords: ["combine", "join", "concatenate", "reorder"],
    acceptsPdfHandoff: true,
  },
  {
    id: "split-pdf",
    title: "Split PDF",
    shortTitle: "Split",
    description: "Separate one page or a whole set for easy conversion into independent PDF files.",
    category: "organize",
    keywords: ["divide", "cut", "ranges", "interval", "zip"],
    acceptsPdfHandoff: true,
  },
  {
    id: "remove-pages",
    title: "Remove pages",
    shortTitle: "Remove",
    description: "Select and delete unwanted pages from a PDF document.",
    category: "organize",
    keywords: ["delete", "drop", "strip", "trim"],
    acceptsPdfHandoff: true,
  },
  {
    id: "extract-pages",
    title: "Extract pages",
    shortTitle: "Extract",
    description: "Pull specific pages out of a PDF into a new PDF or separate ZIP files.",
    category: "organize",
    keywords: ["pull", "select", "subset", "save pages"],
    acceptsPdfHandoff: true,
  },
  {
    id: "organize-pdf",
    title: "Organize PDF",
    shortTitle: "Organize",
    description: "Sort pages of your PDF file however you like, rotate, duplicate, or insert blank/extra PDFs.",
    category: "organize",
    badge: "Studio",
    keywords: ["reorder", "sort", "arrange", "duplicate", "insert"],
    acceptsPdfHandoff: true,
  },
  {
    id: "scan-to-pdf",
    title: "Scan to PDF",
    shortTitle: "Scan",
    description: "Capture document scans from webcam or phone QR sync directly into your browser as a PDF.",
    category: "organize",
    badge: "Camera + QR",
    keywords: ["camera", "mobile", "scanner", "qr", "enhance", "receipt"],
    acceptsPdfHandoff: false,
  },

  // ── Optimize PDF (3) ─────────────────────────────────────────────────────
  {
    id: "compress-pdf",
    title: "Compress PDF",
    shortTitle: "Compress",
    description: "Reduce file size while optimizing for maximal PDF quality.",
    category: "optimize",
    keywords: ["shrink", "reduce", "size", "optimize", "dpi", "grayscale"],
    acceptsPdfHandoff: true,
  },
  {
    id: "repair-pdf",
    title: "Repair PDF",
    shortTitle: "Repair",
    description: "Repair a damaged PDF and recover data from corrupt files.",
    category: "optimize",
    keywords: ["fix", "recover", "corrupt", "broken", "xref"],
    acceptsPdfHandoff: true,
  },
  {
    id: "ocr-pdf",
    title: "OCR PDF",
    shortTitle: "OCR",
    description: "Convert scanned PDFs into searchable and selectable text documents.",
    category: "optimize",
    badge: "Tesseract AI",
    keywords: ["ocr", "recognize", "text", "scanned", "searchable", "extract text"],
    acceptsPdfHandoff: true,
  },

  // ── Convert to PDF (5) ───────────────────────────────────────────────────
  {
    id: "jpg-to-pdf",
    title: "JPG to PDF",
    shortTitle: "JPG → PDF",
    description: "Convert JPG, PNG, and WEBP images to PDF with adjustable orientation and margins.",
    category: "convert-to",
    keywords: ["images", "png", "webp", "photos", "pictures"],
    acceptsPdfHandoff: false,
  },
  {
    id: "word-to-pdf",
    title: "WORD to PDF",
    shortTitle: "Word → PDF",
    description: "Make DOC and DOCX files easy to read by converting them to PDF.",
    category: "convert-to",
    keywords: ["docx", "doc", "document", "writer"],
    acceptsPdfHandoff: false,
  },
  {
    id: "powerpoint-to-pdf",
    title: "POWERPOINT to PDF",
    shortTitle: "PPT → PDF",
    description: "Make PPT and PPTX slideshows easy to view by converting them to PDF.",
    category: "convert-to",
    keywords: ["pptx", "ppt", "slides", "presentation"],
    acceptsPdfHandoff: false,
  },
  {
    id: "excel-to-pdf",
    title: "EXCEL to PDF",
    shortTitle: "Excel → PDF",
    description: "Make Excel spreadsheets and CSV tables easy to read by converting them to PDF.",
    category: "convert-to",
    keywords: ["xlsx", "xls", "csv", "spreadsheet", "sheets", "table"],
    acceptsPdfHandoff: false,
  },
  {
    id: "html-to-pdf",
    title: "HTML to PDF",
    shortTitle: "HTML → PDF",
    description: "Convert HTML files, rich markup, or webpages into clean paginated PDFs.",
    category: "convert-to",
    keywords: ["webpage", "html", "css", "markup", "web"],
    acceptsPdfHandoff: false,
  },

  // ── Convert from PDF (5) ─────────────────────────────────────────────────
  {
    id: "pdf-to-jpg",
    title: "PDF to JPG",
    shortTitle: "PDF → JPG",
    description: "Convert each PDF page into JPG/PNG/WEBP images or extract all embedded images.",
    category: "convert-from",
    keywords: ["images", "png", "webp", "extract images", "zip", "render"],
    acceptsPdfHandoff: true,
  },
  {
    id: "pdf-to-word",
    title: "PDF to WORD",
    shortTitle: "PDF → Word",
    description: "Convert PDF documents into editable DOCX files with text structure or visual layout.",
    category: "convert-from",
    keywords: ["docx", "doc", "word", "editable"],
    acceptsPdfHandoff: true,
  },
  {
    id: "pdf-to-powerpoint",
    title: "PDF to POWERPOINT",
    shortTitle: "PDF → PPTX",
    description: "Turn your PDF files into easy-to-edit PPTX slides and presentations.",
    category: "convert-from",
    keywords: ["pptx", "slides", "presentation", "deck"],
    acceptsPdfHandoff: true,
  },
  {
    id: "pdf-to-excel",
    title: "PDF to EXCEL",
    shortTitle: "PDF → Excel",
    description: "Pull data straight from PDFs into editable Excel XLSX or CSV spreadsheets.",
    category: "convert-from",
    keywords: ["xlsx", "csv", "tables", "spreadsheet", "data"],
    acceptsPdfHandoff: true,
  },
  {
    id: "pdf-to-pdfa",
    title: "PDF to PDF/A",
    shortTitle: "PDF/A",
    description: "Transform your PDF to ISO-standardized PDF/A-1b, 2b, or 3b for long-term archiving.",
    category: "convert-from",
    badge: "ISO 19005",
    keywords: ["archive", "iso", "pdfa", "compliance", "icc", "xmp"],
    acceptsPdfHandoff: true,
  },

  // ── Edit PDF (6) ─────────────────────────────────────────────────────────
  {
    id: "rotate-pdf",
    title: "Rotate PDF",
    shortTitle: "Rotate",
    description: "Rotate your PDFs the way you need them — single pages, all pages, or multiple files.",
    category: "edit",
    keywords: ["turn", "orientation", "portrait", "landscape", "90", "180"],
    acceptsPdfHandoff: true,
  },
  {
    id: "add-page-numbers",
    title: "Add page numbers",
    shortTitle: "Page Numbers",
    description: "Add page numbers into PDFs with ease. Choose positions, dimensions, and typography.",
    category: "edit",
    keywords: ["pagination", "footer", "header", "roman", "numbering"],
    acceptsPdfHandoff: true,
  },
  {
    id: "add-watermark",
    title: "Add watermark",
    shortTitle: "Watermark",
    description: "Stamp an image or text over your PDF in seconds with custom angle, opacity, and tiling.",
    category: "edit",
    keywords: ["stamp", "confidential", "draft", "logo", "mosaic"],
    acceptsPdfHandoff: true,
  },
  {
    id: "crop-pdf",
    title: "Crop PDF",
    shortTitle: "Crop",
    description: "Crop margins of PDF documents or select specific areas, including auto-trim whitespace.",
    category: "edit",
    keywords: ["trim", "margins", "cropbox", "whitespace"],
    acceptsPdfHandoff: true,
  },
  {
    id: "edit-pdf",
    title: "Edit PDF",
    shortTitle: "Edit",
    description: "Add text, images, shapes, highlights, or freehand annotations to a PDF document.",
    category: "edit",
    badge: "Canvas Editor",
    keywords: ["annotate", "draw", "text", "shapes", "highlight", "comment"],
    acceptsPdfHandoff: true,
  },
  {
    id: "pdf-forms",
    title: "PDF Forms",
    shortTitle: "Forms",
    description: "Detect fields automatically, build fillable AcroForm PDFs, or fill out existing forms.",
    category: "edit",
    badge: "AcroForm",
    keywords: ["fillable", "checkbox", "dropdown", "radio", "form builder"],
    acceptsPdfHandoff: true,
  },

  // ── PDF Security (5) ─────────────────────────────────────────────────────
  {
    id: "unlock-pdf",
    title: "Unlock PDF",
    shortTitle: "Unlock",
    description: "Remove PDF password security, giving you the freedom to use your PDFs as you want.",
    category: "security",
    keywords: ["decrypt", "password", "remove security", "open"],
    acceptsPdfHandoff: true,
  },
  {
    id: "protect-pdf",
    title: "Protect PDF",
    shortTitle: "Protect",
    description: "Encrypt PDF files with AES-256 passwords and granular usage permissions.",
    category: "security",
    badge: "AES-256",
    keywords: ["encrypt", "lock", "password", "permissions", "security"],
    acceptsPdfHandoff: true,
  },
  {
    id: "sign-pdf",
    title: "Sign PDF",
    shortTitle: "Sign",
    description: "Sign yourself with draw/type/upload signatures or prepare signature-request placeholders.",
    category: "security",
    keywords: ["signature", "esign", "initials", "certificate", "request"],
    acceptsPdfHandoff: true,
  },
  {
    id: "redact-pdf",
    title: "Redact PDF",
    shortTitle: "Redact",
    description: "Permanently black out and destroy sensitive text, PII, and graphics from PDFs.",
    category: "security",
    badge: "Permanent Burn",
    keywords: ["censor", "black out", "pii", "ssn", "email", "sanitize"],
    acceptsPdfHandoff: true,
  },
  {
    id: "compare-pdf",
    title: "Compare PDF",
    shortTitle: "Compare",
    description: "Show a side-by-side document comparison, pixel visual diff, and semantic word diff.",
    category: "security",
    keywords: ["diff", "changes", "versions", "side by side", "compare"],
    acceptsPdfHandoff: true,
  },
];

export interface PdfPage {
  id: number;          // 0-indexed
  imageUrl: string;    // data: URL of the rendered thumbnail
  width?: number;      // PDF points at scale 1
  height?: number;     // PDF points at scale 1
  rotation?: number;   // existing PDF page rotation in degrees
}

export interface ImageFileItem {
  id: string;
  file: File;
  previewUrl: string;
  rotation: 0 | 90 | 180 | 270;
}

export interface MergePdfItem {
  id: string;
  file: File;
  pageCount?: number;
  thumbnailUrl?: string;
}

export interface OrganizerPageItem {
  uid: string;
  sourceFileId: string;   // key in sourceFiles map, or "BLANK"
  sourcePageIndex: number;
  thumbnailUrl: string;
  rotationDelta: number;  // 0, 90, 180, 270
  isBlank?: boolean;
}

export interface TextItemBox {
  str: string;
  x: number;        // normalized 0..1 from left
  y: number;        // normalized 0..1 from top
  width: number;    // normalized 0..1
  height: number;   // normalized 0..1
  pdfX: number;     // raw PDF points from left
  pdfY: number;     // raw PDF points from bottom
  pdfWidth: number;
  pdfHeight: number;
  fontSize: number;
  fontName: string;
  hasEOL: boolean;
}

export type AnnotationKind =
  | "text"
  | "image"
  | "rect"
  | "ellipse"
  | "line"
  | "arrow"
  | "highlight"
  | "freehand";

export interface EditAnnotation {
  id: string;
  pageIndex: number;
  kind: AnnotationKind;
  // Normalized 0..1 top-left coordinates
  x: number;
  y: number;
  width: number;
  height: number;
  // Optional end point for line/arrow
  x2?: number;
  y2?: number;
  // Freehand points normalized 0..1
  points?: Array<{ x: number; y: number }>;
  // Text properties
  text?: string;
  fontFamily?: "Helvetica" | "TimesRoman" | "Courier";
  fontSize?: number;
  bold?: boolean;
  italic?: boolean;
  // Image properties
  imageDataUrl?: string;
  // Style
  color: string;
  fillColor?: string;
  strokeWidth: number;
  opacity: number;
}

export type FormFieldType = "text" | "checkbox" | "dropdown" | "radio";

export interface FormFieldDraft {
  id: string;
  pageIndex: number;
  type: FormFieldType;
  name: string;
  // Normalized 0..1 top-left coordinates
  x: number;
  y: number;
  width: number;
  height: number;
  defaultValue?: string;
  checked?: boolean;
  options?: string[];
  required?: boolean;
  multiline?: boolean;
  fontSize?: number;
  detected?: boolean;
}

export interface RedactionRect {
  id: string;
  pageIndex: number;
  x: number;      // normalized 0..1 from left
  y: number;      // normalized 0..1 from top
  width: number;  // normalized 0..1
  height: number; // normalized 0..1
  matchedText?: string;
  source?: "manual" | "search" | "pii";
}

export interface SignaturePlacement {
  id: string;
  pageIndex: number;
  kind: "signature" | "initials" | "date" | "text" | "placeholder";
  x: number;      // normalized 0..1 from left
  y: number;      // normalized 0..1 from top
  width: number;  // normalized 0..1
  height: number; // normalized 0..1
  imageDataUrl?: string;
  text?: string;
  color?: string;
  signerLabel?: string;
}

export interface DiffWordSegment {
  type: "equal" | "added" | "removed";
  value: string;
}

export interface DiffPageResult {
  pageIndex: number;
  diffPercent: number;
  visualDiffDataUrl?: string;
  imageAUrl?: string;
  imageBUrl?: string;
  segments: DiffWordSegment[];
  addedWords: number;
  removedWords: number;
}

export interface RepairDiagnostic {
  step: string;
  status: "ok" | "fixed" | "warn";
  detail: string;
}

export interface PdfACheckItem {
  label: string;
  status: "pass" | "note";
  detail: string;
}
