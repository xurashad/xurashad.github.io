/**
 * AcroForm inspection, filling, heuristic field detection, and form building
 * using @cantoo/pdf-lib and PDF.js text geometry.
 */

import type { FormFieldDraft, FormFieldType } from "./types";
import { extractPageTextItems, openPdfDocument } from "./pdfRenderer";
import { toWinAnsiSafe } from "./pdfOperations";

export interface ExistingFormFieldInfo {
  name: string;
  type: FormFieldType | "other";
  value: string;
  checked?: boolean;
  options?: string[];
  readOnly: boolean;
}

export async function inspectPdfForm(
  file: File
): Promise<ExistingFormFieldInfo[]> {
  const {
    PDFDocument,
    PDFTextField,
    PDFCheckBox,
    PDFDropdown,
    PDFRadioGroup,
    PDFOptionList,
  } = await import("@cantoo/pdf-lib");

  const doc = await PDFDocument.load(await file.arrayBuffer(), {
    ignoreEncryption: true,
  });
  const form = doc.getForm();
  const fields = form.getFields();

  return fields.map((f) => {
    const name = f.getName();
    const readOnly = f.isReadOnly();
    if (f instanceof PDFTextField) {
      return {
        name,
        type: "text",
        value: f.getText() ?? "",
        readOnly,
      };
    }
    if (f instanceof PDFCheckBox) {
      return {
        name,
        type: "checkbox",
        value: f.isChecked() ? "true" : "false",
        checked: f.isChecked(),
        readOnly,
      };
    }
    if (f instanceof PDFDropdown) {
      return {
        name,
        type: "dropdown",
        value: f.getSelected()[0] ?? "",
        options: f.getOptions(),
        readOnly,
      };
    }
    if (f instanceof PDFRadioGroup) {
      return {
        name,
        type: "radio",
        value: f.getSelected() ?? "",
        options: f.getOptions(),
        readOnly,
      };
    }
    if (f instanceof PDFOptionList) {
      return {
        name,
        type: "dropdown",
        value: f.getSelected()[0] ?? "",
        options: f.getOptions(),
        readOnly,
      };
    }
    return {
      name,
      type: "other",
      value: "",
      readOnly,
    };
  });
}

export async function fillPdfForm(
  file: File,
  values: Record<string, string | boolean>,
  flatten: boolean
): Promise<Blob> {
  const {
    PDFDocument,
    PDFTextField,
    PDFCheckBox,
    PDFDropdown,
    PDFRadioGroup,
  } = await import("@cantoo/pdf-lib");

  const doc = await PDFDocument.load(await file.arrayBuffer());
  const form = doc.getForm();

  for (const field of form.getFields()) {
    const name = field.getName();
    if (!(name in values)) continue;
    const val = values[name];
    try {
      if (field instanceof PDFTextField) {
        field.setText(toWinAnsiSafe(String(val ?? "")));
      } else if (field instanceof PDFCheckBox) {
        if (val) field.check();
        else field.uncheck();
      } else if (field instanceof PDFDropdown && typeof val === "string" && val) {
        field.select(val);
      } else if (field instanceof PDFRadioGroup && typeof val === "string" && val) {
        field.select(val);
      }
    } catch {
      // Skip invalid option values gracefully
    }
  }

  if (flatten) {
    form.flatten();
  }

  const bytes = await doc.save();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}

/**
 * Heuristic detector scanning PDF pages for underscore lines, empty checkbox glyphs,
 * and labeled prompts (Name:, Date:, Email:, etc.) to propose fillable fields.
 */
export async function autoDetectFormFields(
  file: File,
  onProgress?: (pct: number) => void
): Promise<FormFieldDraft[]> {
  const pdf = await openPdfDocument(file);
  const numPages = pdf.numPages;
  await pdf.destroy?.();

  const drafts: FormFieldDraft[] = [];
  const usedNames = new Set<string>();
  const uniqueName = (base: string) => {
    const clean = base.replace(/[^a-zA-Z0-9_]/g, "_").replace(/^_+|_+$/g, "") || "field";
    let candidate = clean;
    let idx = 2;
    while (usedNames.has(candidate)) {
      candidate = `${clean}_${idx++}`;
    }
    usedNames.add(candidate);
    return candidate;
  };

  for (let p = 0; p < numPages; p++) {
    const { items } = await extractPageTextItems(file, p);

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const txt = item.str.trim();

      // 1. Underscore blank lines (e.g. "________")
      if (/^_{4,}$/.test(txt)) {
        const prev = items[i - 1]?.str.trim().replace(/:$/, "") ?? "";
        const label = prev && prev.length < 28 ? prev : `Field_P${p + 1}`;
        drafts.push({
          id: crypto.randomUUID(),
          pageIndex: p,
          type: "text",
          name: uniqueName(label),
          x: item.x,
          y: Math.max(0.01, item.y - 0.014),
          width: Math.max(0.14, Math.min(0.5, item.width + 0.02)),
          height: 0.028,
          fontSize: 11,
          detected: true,
        });
        continue;
      }

      // 2. Checkbox glyphs
      if (/^(☐|□|\[\s?\])$/.test(txt)) {
        const next = items[i + 1]?.str.trim() ?? `Option_P${p + 1}`;
        drafts.push({
          id: crypto.randomUUID(),
          pageIndex: p,
          type: "checkbox",
          name: uniqueName(next.slice(0, 24)),
          x: item.x,
          y: item.y,
          width: 0.024,
          height: 0.022,
          detected: true,
        });
        continue;
      }

      // 3. Label ending in ":" with open space to its right on the same row
      if (
        /^[A-Za-z][A-Za-z0-9 /()-]{1,26}:$/.test(txt) &&
        !txt.toLowerCase().startsWith("http")
      ) {
        const rightEdge = item.x + item.width;
        const hasRightNeighbor = items.some(
          (other, oi) =>
            oi !== i &&
            Math.abs(other.y - item.y) < 0.015 &&
            other.x > rightEdge &&
            other.x - rightEdge < 0.12
        );
        if (!hasRightNeighbor && rightEdge < 0.78) {
          drafts.push({
            id: crypto.randomUUID(),
            pageIndex: p,
            type: "text",
            name: uniqueName(txt.replace(/:$/, "")),
            x: Math.min(0.8, rightEdge + 0.012),
            y: Math.max(0.01, item.y - 0.004),
            width: Math.min(0.32, 0.88 - rightEdge),
            height: 0.028,
            fontSize: 11,
            detected: true,
          });
        }
      }
    }

    onProgress?.(Math.round(((p + 1) / numPages) * 100));
  }

  return drafts;
}

export async function createFillablePdf(
  file: File,
  drafts: FormFieldDraft[],
  flatten = false
): Promise<Blob> {
  const { PDFDocument, rgb } = await import("@cantoo/pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer());
  const pages = doc.getPages();
  const form = doc.getForm();

  const seenNames = new Set<string>(form.getFields().map((f) => f.getName()));
  const nextUnique = (raw: string) => {
    const base = raw.trim() || "Field";
    let name = base;
    let n = 2;
    while (seenNames.has(name)) {
      name = `${base}_${n++}`;
    }
    seenNames.add(name);
    return name;
  };

  for (const draft of drafts) {
    const page = pages[draft.pageIndex];
    if (!page) continue;
    const { width: pw, height: ph } = page.getSize();
    const x = draft.x * pw;
    const w = Math.max(14, draft.width * pw);
    const h = Math.max(14, draft.height * ph);
    const y = ph - draft.y * ph - h;
    const name = nextUnique(draft.name);

    if (draft.type === "text") {
      const tf = form.createTextField(name);
      if (draft.multiline) tf.enableMultiline();
      if (draft.required) tf.enableRequired();
      if (draft.defaultValue) tf.setText(toWinAnsiSafe(draft.defaultValue));
      tf.addToPage(page, {
        x,
        y,
        width: w,
        height: h,
        borderWidth: 1,
        borderColor: rgb(0.35, 0.45, 0.65),
        backgroundColor: rgb(0.97, 0.98, 1),
      });
      if (draft.fontSize) tf.setFontSize(draft.fontSize);
    } else if (draft.type === "checkbox") {
      const cb = form.createCheckBox(name);
      if (draft.checked) cb.check();
      cb.addToPage(page, {
        x,
        y,
        width: w,
        height: h,
        borderWidth: 1,
        borderColor: rgb(0.35, 0.45, 0.65),
        backgroundColor: rgb(0.97, 0.98, 1),
      });
    } else if (draft.type === "dropdown") {
      const dd = form.createDropdown(name);
      const opts = draft.options?.length ? draft.options : ["Option 1", "Option 2"];
      dd.addOptions(opts);
      if (draft.defaultValue && opts.includes(draft.defaultValue)) {
        dd.select(draft.defaultValue);
      }
      dd.addToPage(page, {
        x,
        y,
        width: w,
        height: h,
        borderWidth: 1,
        borderColor: rgb(0.35, 0.45, 0.65),
        backgroundColor: rgb(0.97, 0.98, 1),
      });
    } else if (draft.type === "radio") {
      const rg = form.createRadioGroup(name);
      const opts = draft.options?.length ? draft.options : ["Yes", "No"];
      const itemW = Math.min(20, h);
      const stepX = Math.max(itemW + 6, w / Math.max(1, opts.length));
      opts.forEach((opt, idx) => {
        rg.addOptionToPage(opt, page, {
          x: x + idx * stepX,
          y,
          width: itemW,
          height: itemW,
          borderWidth: 1,
          borderColor: rgb(0.35, 0.45, 0.65),
        });
      });
      if (draft.defaultValue && opts.includes(draft.defaultValue)) {
        rg.select(draft.defaultValue);
      }
    }
  }

  if (flatten) {
    form.flatten();
  }

  const bytes = await doc.save();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: "application/pdf" });
}
