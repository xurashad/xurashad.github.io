"use client";

import { useState, useEffect } from "react";
import { Download, X, ZoomIn, ZoomOut } from "lucide-react";

interface ImageLightboxProps {
  src: string;
  alt: string;
  onClose: () => void;
  onNotify: (msg: string, type?: "success" | "error" | "info") => void;
}

export function ImageLightbox({
  src,
  alt,
  onClose,
  onNotify,
}: ImageLightboxProps) {
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleDownload = async () => {
    const filename = `chatbot-image-${Date.now()}.png`;
    try {
      if (src.startsWith("data:")) {
        const a = document.createElement("a");
        a.href = src;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        onNotify("Image download started", "success");
        return;
      }
      const res = await fetch(src);
      if (!res.ok) throw new Error("Fetch failed");
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(objUrl), 1500);
      onNotify("Image download started", "success");
    } catch {
      window.open(src, "_blank", "noopener,noreferrer");
      onNotify("Opened image in a new tab to save", "info");
    }
  };

  return (
    <div
      className="cb-lightbox"
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cb-lightbox-toolbar">
        <button
          type="button"
          className="cb-lightbox-btn"
          onClick={() => setZoomed((z) => !z)}
          aria-label={zoomed ? "Zoom out" : "Zoom in"}
        >
          {zoomed ? <ZoomOut size={18} /> : <ZoomIn size={18} />}
          <span>{zoomed ? "Reset" : "Zoom"}</span>
        </button>
        <button
          type="button"
          className="cb-lightbox-btn cb-lightbox-primary"
          onClick={handleDownload}
          aria-label="Download image"
        >
          <Download size={18} />
          <span>Download</span>
        </button>
        <button
          type="button"
          className="cb-lightbox-btn"
          onClick={onClose}
          aria-label="Close image preview"
        >
          <X size={18} />
        </button>
      </div>
      <div className={`cb-lightbox-stage ${zoomed ? "is-zoomed" : ""}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className={`cb-lightbox-img ${zoomed ? "is-zoomed" : ""}`}
          onClick={() => setZoomed((z) => !z)}
        />
      </div>
    </div>
  );
}
