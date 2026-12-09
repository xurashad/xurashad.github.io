"use client";

import { useState, useCallback } from "react";
import { Loader2, Lock, Eye, EyeOff, Plus } from "lucide-react";
import {
  DropZone,
  ToolbarBtn,
  ErrorBox,
  SectionCard,
  SelectField,
  InputField,
  ToggleSwitch,
  ResultBanner,
  useInitialFile,
  type CommonToolProps,
} from "./SharedUI";
import {
  protectPdf,
  downloadBlob,
  blobToFile,
  formatFileSize,
} from "../lib/pdfOperations";

type Phase = "upload" | "ready" | "processing" | "error";

const isPdf = (f: File) =>
  f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf");

export function ProtectTool({
  onBack,
  initialFile,
  onHandoff,
}: CommonToolProps) {
  const [phase, setPhase] = useState<Phase>("upload");
  const [file, setFile] = useState<File | null>(null);

  const [userPassword, setUserPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [algorithm, setAlgorithm] = useState<"AES-256" | "AES-128" | "RC4-128">("AES-256");

  const [printing, setPrinting] = useState<"none" | "lowResolution" | "highResolution">("highResolution");
  const [modifying, setModifying] = useState(false);
  const [copying, setCopying] = useState(false);
  const [annotating, setAnnotating] = useState(true);
  const [fillingForms, setFillingForms] = useState(true);

  const [error, setError] = useState("");
  const [outputFile, setOutputFile] = useState<File | null>(null);

  const handleFiles = useCallback((files: File[]) => {
    const f = files[0];
    if (!f || !isPdf(f)) {
      setError("Please upload a valid PDF file.");
      setPhase("error");
      return;
    }
    setFile(f);
    setOutputFile(null);
    setPhase("ready");
  }, []);

  const onInitialFile = useCallback((f: File) => handleFiles([f]), [handleFiles]);
  useInitialFile(initialFile, onInitialFile);

  const strengthScore =
    userPassword.length === 0
      ? 0
      : (userPassword.length >= 8 ? 1 : 0) +
        (/[A-Z]/.test(userPassword) && /[a-z]/.test(userPassword) ? 1 : 0) +
        (/\d/.test(userPassword) ? 1 : 0) +
        (/[^A-Za-z0-9]/.test(userPassword) ? 1 : 0);

  const strengthLabel = ["Enter password", "Weak", "Fair", "Strong", "Very Strong"][strengthScore];
  const mismatch = confirmPw.length > 0 && userPassword !== confirmPw;

  const handleProtect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !userPassword || mismatch) return;
    setPhase("processing");
    try {
      const blob = await protectPdf(file, {
        userPassword,
        ownerPassword: ownerPassword.trim() || userPassword,
        algorithm,
        permissions: {
          printing,
          modifying,
          copying,
          annotating,
          fillingForms,
        },
      });
      const outName = `${file.name.replace(/\.pdf$/i, "")}_protected.pdf`;
      downloadBlob(blob, outName);
      setOutputFile(blobToFile(blob, outName));
      setPhase("ready");
    } catch {
      setError("Failed to encrypt PDF.");
      setPhase("error");
    }
  };

  if (phase === "upload") {
    return (
      <div className="max-w-2xl mx-auto">
        <DropZone
          accept="application/pdf,.pdf"
          label="PDF files only"
          hint="Encrypt PDFs client-side with AES-256 and fine-grained usage permissions"
          onFiles={handleFiles}
        />
      </div>
    );
  }

  if (phase === "error") {
    return (
      <ErrorBox
        message={error}
        onRetry={() => {
          setPhase("upload");
          setFile(null);
        }}
      />
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground/90">{file?.name}</p>
          <p className="text-xs font-mono text-foreground/50">
            {file ? formatFileSize(file.size) : ""} · Client-side Web Crypto encryption
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ToolbarBtn variant="secondary" onClick={() => { setPhase("upload"); setFile(null); }}>
            <Plus size={13} /> Change PDF
          </ToolbarBtn>
          <ToolbarBtn variant="danger" onClick={onBack}>
            ← Back
          </ToolbarBtn>
        </div>
      </div>

      <form onSubmit={handleProtect} className="space-y-4">
        <SectionCard title="Encryption Passwords">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[10px] font-mono text-foreground/50 uppercase tracking-widest">
                Open Password (User)
              </span>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  required
                  value={userPassword}
                  onChange={(e) => setUserPassword(e.target.value)}
                  placeholder="Required to open PDF"
                  className="w-full pr-9 pl-3 py-1.5 rounded-lg border border-foreground/15 dark:border-white/12 bg-background text-xs text-foreground/90 focus:outline-none focus:border-quantum/50"
                />
                <button
                  type="button"
                  onClick={() => setShowPw(!showPw)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-foreground/45 cursor-pointer"
                >
                  {showPw ? <EyeOff size={13} /> : <Eye size={13} />}
                </button>
              </div>
            </label>

            <InputField
              label="Confirm Password"
              type={showPw ? "text" : "password"}
              required
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              placeholder="Re-enter password"
            />
          </div>

          {userPassword && (
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1.5 rounded-full bg-foreground/10 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    strengthScore <= 1
                      ? "bg-crimson w-1/4"
                      : strengthScore === 2
                        ? "bg-amber-500 w-2/4"
                        : strengthScore === 3
                          ? "bg-quantum w-3/4"
                          : "bg-olive-500 w-full"
                  }`}
                />
              </div>
              <span className="text-[11px] font-mono text-foreground/60">{strengthLabel}</span>
            </div>
          )}

          {mismatch && (
            <p className="text-xs text-crimson">Passwords do not match.</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <InputField
              label="Owner / Permissions Password (optional)"
              type={showPw ? "text" : "password"}
              value={ownerPassword}
              onChange={(e) => setOwnerPassword(e.target.value)}
              placeholder="Defaults to Open Password"
            />
            <SelectField
              label="Cipher Algorithm"
              value={algorithm}
              onChange={(e) =>
                setAlgorithm(e.target.value as "AES-256" | "AES-128" | "RC4-128")
              }
            >
              <option value="AES-256">AES-256 (ISO 32000-2 Recommended)</option>
              <option value="AES-128">AES-128</option>
              <option value="RC4-128">RC4-128 (Legacy Viewers)</option>
            </SelectField>
          </div>
        </SectionCard>

        <SectionCard title="Document Permissions">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SelectField
              label="Printing"
              value={printing}
              onChange={(e) =>
                setPrinting(e.target.value as "none" | "lowResolution" | "highResolution")
              }
            >
              <option value="highResolution">Allow High-Res Printing</option>
              <option value="lowResolution">Low-Res Only</option>
              <option value="none">Disable Printing</option>
            </SelectField>
            <div className="space-y-2 pt-1">
              <ToggleSwitch label="Allow copying text & images" checked={copying} onChange={setCopying} />
              <ToggleSwitch label="Allow modifying document" checked={modifying} onChange={setModifying} />
              <ToggleSwitch label="Allow annotations & comments" checked={annotating} onChange={setAnnotating} />
              <ToggleSwitch label="Allow filling form fields" checked={fillingForms} onChange={setFillingForms} />
            </div>
          </div>
        </SectionCard>

        {outputFile && (
          <ResultBanner
            title="PDF encrypted successfully"
            subtitle={`Cipher: ${algorithm}`}
            outputFile={outputFile}
            onDownload={() => downloadBlob(outputFile, outputFile.name)}
            onHandoff={onHandoff}
            currentToolId="protect-pdf"
          />
        )}

        <div className="flex justify-end">
          <ToolbarBtn
            type="submit"
            variant="primary"
            disabled={!userPassword || mismatch || phase === "processing"}
            className="px-5 py-2.5 text-sm"
          >
            {phase === "processing" ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Encrypting…
              </>
            ) : (
              <>
                <Lock size={15} /> Protect PDF
              </>
            )}
          </ToolbarBtn>
        </div>
      </form>
    </div>
  );
}
