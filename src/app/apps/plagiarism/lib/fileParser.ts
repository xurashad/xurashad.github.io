/**
 * File text extraction module.
 * - Text formats: native FileReader
 * - DOCX/DOC: dynamically imports bundled `mammoth` package
 * - PDF: dynamically loads `pdf.js` on-demand only when a user uploads a PDF
 */

type SupportedExtension = "txt" | "md" | "html" | "csv" | "docx" | "doc" | "pdf";

const TEXT_EXTENSIONS: SupportedExtension[] = ["txt", "md", "html", "csv"];
const DOCX_EXTENSIONS: SupportedExtension[] = ["docx", "doc"];

const PDF_JS_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const PDF_WORKER_CDN = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

async function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) ?? "");
    reader.onerror = () => reject(new Error("Failed to read text file."));
    reader.readAsText(file);
  });
}

interface PdfTextItem {
  str: string;
}

interface PdfPageProxy {
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
}

interface PdfDocumentProxy {
  numPages: number;
  getPage(pageNumber: number): Promise<PdfPageProxy>;
}

interface PdfJsGlobal {
  GlobalWorkerOptions?: { workerSrc: string };
  getDocument(opts: { data: ArrayBuffer }): { promise: Promise<PdfDocumentProxy> };
}

type WindowWithPdfJs = Window & {
  pdfjsLib?: PdfJsGlobal;
};

let pdfJsLoadPromise: Promise<PdfJsGlobal> | null = null;

function loadPdfJsOnDemand(): Promise<PdfJsGlobal> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("PDF parsing requires a browser environment."));
  }

  const existing = (window as WindowWithPdfJs).pdfjsLib;
  if (existing) {
    if (existing.GlobalWorkerOptions && !existing.GlobalWorkerOptions.workerSrc) {
      existing.GlobalWorkerOptions.workerSrc = PDF_WORKER_CDN;
    }
    return Promise.resolve(existing);
  }

  if (pdfJsLoadPromise) return pdfJsLoadPromise;

  pdfJsLoadPromise = new Promise<PdfJsGlobal>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PDF_JS_CDN;
    script.async = true;
    script.crossOrigin = "anonymous";
    script.onload = () => {
      const lib = (window as WindowWithPdfJs).pdfjsLib;
      if (!lib) {
        pdfJsLoadPromise = null;
        reject(new Error("PDF.js loaded but failed to initialise."));
        return;
      }
      if (lib.GlobalWorkerOptions && !lib.GlobalWorkerOptions.workerSrc) {
        lib.GlobalWorkerOptions.workerSrc = PDF_WORKER_CDN;
      }
      resolve(lib);
    };
    script.onerror = () => {
      pdfJsLoadPromise = null;
      reject(new Error("Could not load PDF parser. Please check your internet connection."));
    };
    document.head.appendChild(script);
  });

  return pdfJsLoadPromise;
}

async function readDocx(file: File): Promise<string> {
  const mammothModule = (await import("mammoth")) as unknown as {
    extractRawText?: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    default?: {
      extractRawText: (opts: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
    };
  };
  const extractor = mammothModule.extractRawText ?? mammothModule.default?.extractRawText;
  if (!extractor) {
    throw new Error("DOCX parser failed to initialise.");
  }
  const arrayBuffer = await file.arrayBuffer();
  const result = await extractor({ arrayBuffer });
  return result.value ?? "";
}

async function readPdf(file: File): Promise<string> {
  const pdfjsLib = await loadPdfJsOnDemand();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    fullText += content.items.map((item) => item.str).join(" ") + "\n\n";
  }
  return fullText.trim();
}

/** Routes a File to the correct parser based on extension. */
export async function extractTextFromFile(file: File): Promise<string> {
  const ext = file.name.split(".").pop()?.toLowerCase() as SupportedExtension | undefined;

  try {
    if (ext && TEXT_EXTENSIONS.includes(ext)) {
      return await readAsText(file);
    } else if (ext && DOCX_EXTENSIONS.includes(ext)) {
      return await readDocx(file);
    } else if (ext === "pdf") {
      return await readPdf(file);
    } else {
      throw new Error(`Unsupported file type: .${ext ?? "unknown"}`);
    }
  } catch (error) {
    console.error("Error reading file:", error);
    if (error instanceof Error && error.message.startsWith("Unsupported file type")) {
      throw error;
    }
    if (error instanceof Error && error.message.includes("internet connection")) {
      throw error;
    }
    throw new Error(
      "Could not extract text from this document. It may be corrupted or encrypted."
    );
  }
}
