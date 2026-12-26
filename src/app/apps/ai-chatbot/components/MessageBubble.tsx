"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Check,
  Copy,
  Pencil,
  RefreshCw,
  Trash2,
  X,
  Activity,
  ZoomIn,
} from "lucide-react";
import type { ChatMessage } from "../lib/models";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface MessageBubbleProps {
  message: ChatMessage;
  index: number;
  isStreaming?: boolean;
  disabled?: boolean;
  onCopy: (text: string) => void;
  onRegenerate: (index: number) => void;
  onEditResend: (index: number, newContent: string) => void;
  onDelete: (index: number) => void;
  onOpenImage: (src: string, alt: string) => void;
}

const AiAvatarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
  </svg>
);

export const MessageBubble = React.memo(function MessageBubble({
  message,
  index,
  isStreaming = false,
  disabled = false,
  onCopy,
  onRegenerate,
  onEditResend,
  onDelete,
  onOpenImage,
}: MessageBubbleProps) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content || "");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopyClick = () => {
    if (!message.content) return;
    onCopy(message.content);
    setCopied(true);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const handleStartEdit = () => {
    setDraft(message.content || "");
    setEditing(true);
  };

  const handleSubmitEdit = () => {
    const trimmed = draft.trim();
    if (!trimmed && !message.image) return;
    setEditing(false);
    onEditResend(index, trimmed);
  };

  const t = message.telemetry;

  return (
    <div className={`cb-msg-wrap ${message.role}`}>
      {message.role === "assistant" && (
        <div className="cb-avatar" aria-hidden="true">
          <AiAvatarIcon />
        </div>
      )}

      <div className="cb-msg">
        {message.image && (
          <button
            type="button"
            className="cb-img-btn"
            onClick={() => onOpenImage(message.image!, "Uploaded image")}
            aria-label="Open uploaded image in lightbox"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={message.image}
              alt="Uploaded"
              className="cb-chat-img"
            />
            <span className="cb-img-zoom-hint">
              <ZoomIn size={14} />
            </span>
          </button>
        )}

        {message.generatedImages?.map((url, j) => (
          <button
            key={j}
            type="button"
            className="cb-img-btn"
            onClick={() => onOpenImage(url, "Generated image")}
            aria-label="Open generated image in lightbox"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt="Generated"
              className="cb-chat-img"
            />
            <span className="cb-img-zoom-hint">
              <ZoomIn size={14} />
            </span>
          </button>
        ))}

        {message.reasoning && (
          <details className="cb-reasoning" open={isStreaming && !message.content}>
            <summary>Thought Process</summary>
            <div className="cb-reasoning-body">
              <MarkdownRenderer text={message.reasoning} />
            </div>
          </details>
        )}

        {editing ? (
          <div className="cb-edit-box">
            <textarea
              className="cb-edit-textarea"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={Math.min(8, Math.max(2, draft.split("\n").length + 1))}
              autoFocus
              aria-label="Edit message"
            />
            <div className="cb-edit-actions">
              <button
                type="button"
                className="cb-pill-btn"
                onClick={() => setEditing(false)}
              >
                <X size={13} />
                <span>Cancel</span>
              </button>
              <button
                type="button"
                className="cb-pill-btn cb-pill-primary"
                onClick={handleSubmitEdit}
                disabled={disabled}
              >
                <Check size={13} />
                <span>Save &amp; Resend</span>
              </button>
            </div>
          </div>
        ) : (
          (message.content || isStreaming) && (
            <div className="cb-msg-content">
              {message.content ? (
                <MarkdownRenderer text={message.content} />
              ) : (
                <div className="cb-typing">
                  <div className="cb-dot" />
                  <div className="cb-dot" />
                  <div className="cb-dot" />
                </div>
              )}
              {isStreaming && message.content && (
                <span className="cb-stream-cursor" aria-hidden="true" />
              )}
            </div>
          )
        )}

        {/* Live streaming telemetry badge */}
        {message.role === "assistant" && t && (
          <div className={`cb-telemetry ${isStreaming ? "is-live" : ""}`}>
            <Activity size={11} />
            {isStreaming && <span className="cb-live-dot" />}
            <span>
              {t.ttftMs !== null ? `TTFT ${t.ttftMs}ms` : "Waiting…"}
            </span>
            <span className="cb-tel-sep">·</span>
            <span>
              {t.tokensPerSec !== null ? `${t.tokensPerSec} tok/s` : "— tok/s"}
            </span>
            <span className="cb-tel-sep">·</span>
            <span>{t.elapsedSec.toFixed(1)}s</span>
            <span className="cb-tel-sep">·</span>
            <span>~{t.promptTokens} ctx</span>
          </div>
        )}

        {/* Per-message action bar */}
        {!editing && !isStreaming && (
          <div className="cb-msg-actions">
            {message.content && (
              <button
                type="button"
                className="cb-msg-action-btn"
                onClick={handleCopyClick}
                title="Copy message"
                aria-label="Copy message"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            )}
            {message.role === "user" && (
              <button
                type="button"
                className="cb-msg-action-btn"
                onClick={handleStartEdit}
                disabled={disabled}
                title="Edit and resend"
                aria-label="Edit and resend message"
              >
                <Pencil size={13} />
                <span>Edit</span>
              </button>
            )}
            {message.role === "assistant" && (
              <button
                type="button"
                className="cb-msg-action-btn"
                onClick={() => onRegenerate(index)}
                disabled={disabled}
                title="Regenerate response"
                aria-label="Regenerate response"
              >
                <RefreshCw size={13} />
                <span>Regenerate</span>
              </button>
            )}
            <button
              type="button"
              className="cb-msg-action-btn cb-msg-action-danger"
              onClick={() => onDelete(index)}
              disabled={disabled}
              title="Delete message"
              aria-label="Delete message"
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
});
