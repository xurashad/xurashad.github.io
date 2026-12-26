"use client";

import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useMemo,
  useDeferredValue,
} from "react";
import Link from "next/link";
import {
  Activity,
  Check,
  Pencil,
  Pin,
  Search,
  Square,
  Trash2,
  X,
} from "lucide-react";
import {
  MODELS,
  MODEL_GROUPS,
  DEFAULT_SETTINGS,
  type Chat,
  type ChatMessage,
  type ImageSettings,
  type StreamTelemetry,
} from "./lib/models";
import {
  estimatePromptTokens,
  fetchAIResponse,
  getStoredApiKeys,
  saveStoredApiKeys,
} from "./lib/api";
import { MessageBubble } from "./components/MessageBubble";
import { ImageLightbox } from "./components/ImageLightbox";
import { formatMarkdownForExport } from "./components/MarkdownRenderer";
import "./chatbot.css";

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isSafeImageSrc(src: string): boolean {
  const trimmed = src.trim();
  return (
    /^https?:\/\//i.test(trimmed) ||
    /^data:image\/(?:png|jpeg|jpg|gif|webp);base64,/i.test(trimmed)
  );
}

/* ── Downscale & compress image on canvas (max 1024px, JPEG 0.82) ─── */
function compressImageFile(file: File, maxDim = 1024, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const { naturalWidth: w, naturalHeight: h } = img;
        const scale = Math.min(1, maxDim / Math.max(w, h, 1));
        const targetW = Math.max(1, Math.round(w * scale));
        const targetH = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement("canvas");
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas unavailable"));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL("image/jpeg", quality));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error("Could not decode image file"));
    };
    img.src = objUrl;
  });
}

/* ── localStorage helpers ─── */
const STORAGE_KEY = "trinity_chats";
const SETTINGS_KEY = "trinity_settings_v2";

function loadChats(): Chat[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((c: Chat) => ({
      ...c,
      messages: Array.isArray(c.messages)
        ? c.messages.map((m) =>
            m.telemetry?.streaming
              ? { ...m, telemetry: { ...m.telemetry, streaming: false } }
              : m
          )
        : [],
    }));
  } catch {
    return [];
  }
}

function saveChats(chats: Chat[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
    return true;
  } catch {
    return false;
  }
}

function loadSettings(): ImageSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<ImageSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function saveSettings(settings: ImageSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

function makeMsgId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/* ── SVG icon ─── */
const AiIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
    <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
  </svg>
);

interface ToastItem {
  id: string;
  msg: string;
  type: "success" | "error" | "info";
}

/* ═══════════════════════════════════════════════════════════════════════════ */

export default function ChatbotApp() {
  /* ── Core state ── */
  const [chats, setChats] = useState<Chat[]>(() => {
    const loaded = loadChats();
    if (loaded.length === 0) {
      return [
        {
          id: Date.now().toString(),
          title: "New Chat",
          messages: [],
          updatedAt: Date.now(),
        },
      ];
    }
    return loaded;
  });
  const [currentChatId, setCurrentChatId] = useState<string>(() => {
    const loaded = loadChats();
    return loaded[0]?.id ?? "";
  });
  const [selectedModel, setSelectedModel] = useState("gemma-4-31b");
  const [isWaiting, setIsWaiting] = useState(false);
  const [streamingMsgId, setStreamingMsgId] = useState<string | null>(null);
  const [liveTelemetry, setLiveTelemetry] = useState<StreamTelemetry | null>(
    null
  );

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarSearch, setSidebarSearch] = useState("");
  const deferredSearch = useDeferredValue(sidebarSearch);
  const [renamingChatId, setRenamingChatId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteChatId, setConfirmDeleteChatId] = useState<string | null>(
    null
  );
  const [confirmHeaderDelete, setConfirmHeaderDelete] = useState(false);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"llm" | "image">("llm");
  const [keysModalOpen, setKeysModalOpen] = useState(false);
  const [openrouterKeyInput, setOpenrouterKeyInput] = useState(
    () => getStoredApiKeys().openrouterKey
  );
  const [pixazoKeyInput, setPixazoKeyInput] = useState(
    () => getStoredApiKeys().pixazoKey
  );
  const [imageSettings, setImageSettings] = useState<ImageSettings>(() =>
    loadSettings()
  );
  const [attachedImage, setAttachedImage] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(
    null
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimersRef = useRef<number[]>([]);
  const chatsRef = useRef<Chat[]>(chats);
  const currentChatIdRef = useRef<string>(currentChatId);

  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    currentChatIdRef.current = currentChatId;
  }, [currentChatId]);

  const activeChat = useMemo(() => {
    return chats.find((c) => c.id === currentChatId) || chats[0];
  }, [chats, currentChatId]);

  const effectiveChatId = activeChat?.id ?? "";

  /* ── Toast helper ── */
  const notify = useCallback(
    (msg: string, type: "success" | "error" | "info" = "info") => {
      const id = makeMsgId();
      setToasts((prev) => [...prev.slice(-3), { id, msg, type }]);
      const timer = window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
        toastTimersRef.current = toastTimersRef.current.filter(
          (tid) => tid !== timer
        );
      }, 3200);
      toastTimersRef.current.push(timer);
    },
    []
  );

  /* ── Cleanup timers & abort controller on unmount ── */
  useEffect(() => {
    const timers = toastTimersRef;
    return () => {
      abortRef.current?.abort();
      timers.current.forEach((tid) => window.clearTimeout(tid));
      timers.current = [];
    };
  }, []);

  /* ── Persist chats & settings ── */
  useEffect(() => {
    const ok = saveChats(chats);
    if (!ok) {
      notify(
        "Browser storage is full — consider deleting old image chats.",
        "error"
      );
    }
  }, [chats, notify]);

  useEffect(() => {
    saveSettings(imageSettings);
  }, [imageSettings]);

  /* ── Auto-scroll ── */
  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
      }
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [activeChat?.messages?.length, streamingMsgId, scrollToBottom]);

  /* ── Lock outer viewport in Focus Mode ── */
  useEffect(() => {
    document.documentElement.classList.add("focus-viewport-lock");
    return () => {
      document.documentElement.classList.remove("focus-viewport-lock");
    };
  }, []);

  /* ── Close modals on Escape ── */
  useEffect(() => {
    if (!settingsOpen && !keysModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSettingsOpen(false);
        setKeysModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen, keysModalOpen]);

  /* ── Textarea auto-resize ── */
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 200) + "px";
    }
  }, [inputText]);

  /* ── Filtered & pinned-sorted chats ── */
  const filteredChats = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    const list = q
      ? chats.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.messages.some((m) =>
              (m.content || "").toLowerCase().includes(q)
            )
        )
      : chats;

    return [...list].sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });
  }, [chats, deferredSearch]);

  /* ── Estimated context tokens for header telemetry ── */
  const contextTokens = useMemo(() => {
    return estimatePromptTokens(
      activeChat?.messages || [],
      imageSettings.systemPrompt
    );
  }, [activeChat?.messages, imageSettings.systemPrompt]);

  /* ── Stop generating ── */
  const stopGenerating = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
      notify("Generation stopped", "info");
    }
  }, [notify]);

  /* ── Core streaming completion runner ── */
  const runCompletion = useCallback(
    async (chatId: string, historyForApi: ChatMessage[]) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const assistantId = makeMsgId();
      const promptTokens = estimatePromptTokens(
        historyForApi,
        imageSettings.systemPrompt
      );
      const initialTelemetry: StreamTelemetry = {
        ttftMs: null,
        tokensPerSec: null,
        elapsedSec: 0,
        promptTokens,
        outputTokens: 0,
        streaming: true,
      };

      const placeholder: ChatMessage = {
        id: assistantId,
        role: "assistant",
        content: "",
        model: selectedModel,
        timestamp: Date.now(),
        telemetry: initialTelemetry,
      };

      setChats((prev) =>
        prev.map((c) =>
          c.id === chatId
            ? {
                ...c,
                messages: [...c.messages, placeholder],
                updatedAt: Date.now(),
              }
            : c
        )
      );

      setIsWaiting(true);
      setStreamingMsgId(assistantId);
      setLiveTelemetry(initialTelemetry);

      try {
        const response = await fetchAIResponse(
          selectedModel,
          historyForApi,
          imageSettings,
          {
            signal: controller.signal,
            onChunk: (update) => {
              setLiveTelemetry(update.telemetry);
              setChats((prev) =>
                prev.map((c) => {
                  if (c.id !== chatId) return c;
                  return {
                    ...c,
                    messages: c.messages.map((m) =>
                      m.id === assistantId
                        ? {
                            ...m,
                            content: update.content,
                            reasoning: update.reasoning,
                            reasoning_details: update.reasoning_details,
                            telemetry: update.telemetry,
                          }
                        : m
                    ),
                  };
                })
              );
              scrollToBottom();
            },
          }
        );

        setChats((prev) =>
          prev.map((c) => {
            if (c.id !== chatId) return c;
            return {
              ...c,
              updatedAt: Date.now(),
              messages: c.messages.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      content: response.content,
                      reasoning: response.reasoning,
                      reasoning_details: response.reasoning_details,
                      generatedImages: response.generatedImages,
                      telemetry: { ...response.telemetry, streaming: false },
                    }
                  : m
              ),
            };
          })
        );
        setLiveTelemetry({ ...response.telemetry, streaming: false });
      } catch (err: unknown) {
        const isAbort =
          err instanceof DOMException && err.name === "AbortError";
        if (isAbort) {
          setChats((prev) =>
            prev.map((c) => {
              if (c.id !== chatId) return c;
              return {
                ...c,
                messages: c.messages.map((m) => {
                  if (m.id !== assistantId) return m;
                  const finalContent =
                    m.content || "*(Generation stopped before any output.)*";
                  return {
                    ...m,
                    content: finalContent,
                    telemetry: m.telemetry
                      ? { ...m.telemetry, streaming: false }
                      : undefined,
                  };
                }),
              };
            })
          );
          setLiveTelemetry((prev) =>
            prev ? { ...prev, streaming: false } : null
          );
        } else {
          const message =
            err instanceof Error ? err.message : "Unknown error";
          setChats((prev) =>
            prev.map((c) => {
              if (c.id !== chatId) return c;
              return {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === assistantId
                    ? {
                        ...m,
                        content: "⚠️ Error: " + message,
                        telemetry: m.telemetry
                          ? { ...m.telemetry, streaming: false }
                          : undefined,
                      }
                    : m
                ),
              };
            })
          );
          notify(message, "error");
        }
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
        setIsWaiting(false);
        setStreamingMsgId(null);
        textareaRef.current?.focus();
      }
    },
    [selectedModel, imageSettings, scrollToBottom, notify]
  );

  /* ── Chat CRUD ── */
  function createNewChat() {
    if (isWaiting) stopGenerating();
    const newChat: Chat = {
      id: Date.now().toString(),
      title: "New Chat",
      messages: [],
      updatedAt: Date.now(),
    };
    setChats((prev) => [newChat, ...prev]);
    setCurrentChatId(newChat.id);
    setSidebarOpen(false);
    setConfirmHeaderDelete(false);
    setLiveTelemetry(null);
  }

  function switchChat(id: string) {
    if (id === effectiveChatId) {
      setSidebarOpen(false);
      return;
    }
    if (isWaiting) stopGenerating();
    setCurrentChatId(id);
    setSidebarOpen(false);
    setConfirmHeaderDelete(false);
    setConfirmDeleteChatId(null);
    setLiveTelemetry(null);
  }

  function deleteChatById(id: string) {
    if (id === effectiveChatId && isWaiting) stopGenerating();
    setChats((prev) => {
      const updated = prev.filter((c) => c.id !== id);
      if (updated.length === 0) {
        const newChat: Chat = {
          id: Date.now().toString(),
          title: "New Chat",
          messages: [],
          updatedAt: Date.now(),
        };
        setCurrentChatId(newChat.id);
        return [newChat];
      }
      if (id === effectiveChatId) {
        setCurrentChatId(updated[0].id);
      }
      return updated;
    });
    setConfirmDeleteChatId(null);
    setConfirmHeaderDelete(false);
    notify("Chat deleted", "info");
  }

  function togglePinChat(id: string) {
    setChats((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
    );
  }

  function startRenameChat(chat: Chat) {
    setRenamingChatId(chat.id);
    setRenameDraft(chat.title);
  }

  function commitRenameChat() {
    if (!renamingChatId) return;
    const trimmed = renameDraft.trim();
    if (trimmed) {
      setChats((prev) =>
        prev.map((c) =>
          c.id === renamingChatId ? { ...c, title: trimmed } : c
        )
      );
      notify("Chat renamed", "success");
    }
    setRenamingChatId(null);
  }

  /* ── Send message ── */
  const sendMessage = useCallback(async () => {
    const text = inputText.trim();
    if ((!text && !attachedImage) || isWaiting) return;

    const targetChatId = effectiveChatId;
    const userMsg: ChatMessage = {
      id: makeMsgId(),
      role: "user",
      content: text,
      image: attachedImage,
      timestamp: Date.now(),
    };

    const existingMessages =
      chatsRef.current.find((c) => c.id === targetChatId)?.messages || [];
    const nextHistory = [...existingMessages, userMsg];

    setChats((prev) =>
      prev.map((c) => {
        if (c.id !== targetChatId) return c;
        const title =
          c.messages.length === 0
            ? (text || "Image prompt").substring(0, 28) +
              ((text || "").length > 28 ? "…" : "")
            : c.title;
        return {
          ...c,
          title,
          messages: [...c.messages, userMsg],
          updatedAt: Date.now(),
        };
      })
    );

    setInputText("");
    setAttachedImage(null);
    await runCompletion(targetChatId, nextHistory);
  }, [inputText, attachedImage, isWaiting, effectiveChatId, runCompletion]);

  /* ── Per-message callbacks (stable for React.memo) ── */
  const handleCopyMessage = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        notify("Copied to clipboard", "success");
      } catch {
        notify("Clipboard access denied", "error");
      }
    },
    [notify]
  );

  const handleDeleteMessage = useCallback(
    (index: number) => {
      const targetChatId = currentChatIdRef.current || chatsRef.current[0]?.id;
      if (!targetChatId) return;
      setChats((prev) =>
        prev.map((c) =>
          c.id === targetChatId
            ? { ...c, messages: c.messages.filter((_, i) => i !== index) }
            : c
        )
      );
      notify("Message removed", "info");
    },
    [notify]
  );

  const handleRegenerateMessage = useCallback(
    async (index: number) => {
      if (isWaiting) return;
      const targetChatId = currentChatIdRef.current || chatsRef.current[0]?.id;
      if (!targetChatId) return;
      const chat = chatsRef.current.find((c) => c.id === targetChatId);
      if (!chat) return;
      const historyUpToPrev = chat.messages.slice(0, index);
      if (historyUpToPrev.length === 0) return;

      setChats((prev) =>
        prev.map((c) =>
          c.id === targetChatId ? { ...c, messages: historyUpToPrev } : c
        )
      );
      await runCompletion(targetChatId, historyUpToPrev);
    },
    [isWaiting, runCompletion]
  );

  const handleEditResend = useCallback(
    async (index: number, newContent: string) => {
      if (isWaiting) return;
      const targetChatId = currentChatIdRef.current || chatsRef.current[0]?.id;
      if (!targetChatId) return;
      const chat = chatsRef.current.find((c) => c.id === targetChatId);
      if (!chat) return;
      const target = chat.messages[index];
      if (!target) return;

      const updatedMsg: ChatMessage = {
        ...target,
        content: newContent,
        timestamp: Date.now(),
      };
      const truncatedHistory = [...chat.messages.slice(0, index), updatedMsg];

      setChats((prev) =>
        prev.map((c) =>
          c.id === targetChatId
            ? { ...c, messages: truncatedHistory, updatedAt: Date.now() }
            : c
        )
      );
      await runCompletion(targetChatId, truncatedHistory);
    },
    [isWaiting, runCompletion]
  );

  const handleOpenImage = useCallback((src: string, alt: string) => {
    setLightbox({ src, alt });
  }, []);

  /* ── Image upload with canvas compression (max 1024px, JPEG 0.82) ── */
  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!MODELS[selectedModel]?.supportsVision) {
      notify(
        "This model doesn't support images. Pick a Vision or Inpainting model.",
        "error"
      );
      return;
    }
    try {
      const compressed = await compressImageFile(file, 1024, 0.82);
      setAttachedImage(compressed);
      textareaRef.current?.focus();
      notify("Image attached (compressed to ≤1024px)", "info");
    } catch {
      notify("Failed to process image file.", "error");
    }
  }

  /* ── Export chat ── */
  function exportChat() {
    if (!activeChat || activeChat.messages.length === 0) {
      notify("Nothing to export in this chat.", "info");
      return;
    }
    const safeTitle = escapeHtmlAttr(activeChat.title);
    let html = `<!DOCTYPE html><html lang="en" data-theme="dark"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Chat: ${safeTitle}</title><style>:root[data-theme="dark"]{--bg:#0f1115;--surface:#202228;--text:#f8fafc;--muted:#94a3b8;--border:#2b2e36;--accent:#3b82f6;--code:#1e1e1e;--user-bg:#2d313a}:root[data-theme="light"]{--bg:#f8fafc;--surface:#fff;--text:#0f172a;--muted:#64748b;--border:#e2e8f0;--accent:#2563eb;--code:#f1f5f9;--user-bg:#e2e8f0}body{font-family:system-ui,-apple-system,sans-serif;background:var(--bg);color:var(--text);padding:20px;margin:0;transition:.3s}.header{display:flex;justify-content:space-between;align-items:center;max-width:800px;margin:0 auto 20px;padding-bottom:15px;border-bottom:1px solid var(--border)}h1{font-size:1.5rem;margin:0}.btn{background:var(--surface);color:var(--text);border:1px solid var(--border);padding:8px 16px;border-radius:8px;cursor:pointer;font-family:inherit}.chat{max-width:800px;margin:0 auto;display:flex;flex-direction:column;gap:24px}.msg{display:flex;flex-direction:column;max-width:85%}.msg.user{align-self:flex-end;align-items:flex-end}.msg.assistant{align-self:flex-start}.role{font-size:.8rem;font-weight:600;color:var(--muted);margin-bottom:4px;text-transform:uppercase}.content{padding:12px 18px;border-radius:20px;white-space:pre-wrap;word-wrap:break-word}.user .content{background:var(--user-bg);border-bottom-right-radius:4px}.assistant .content{background:transparent;padding:0}pre{background:var(--code);padding:14px;border-radius:8px;overflow-x:auto;font-family:monospace;border:1px solid var(--border)}code.cb-inline{background:var(--surface);padding:2px 6px;border-radius:4px;font-family:monospace;border:1px solid var(--border);color:var(--accent)}.reasoning{background:var(--surface);border-left:3px solid var(--muted);padding:12px;margin-bottom:16px;font-size:.9em;border-radius:8px;color:var(--muted)}img{max-width:100%;border-radius:12px;margin-top:10px;border:1px solid var(--border)}</style></head><body><div class="header"><h1>${safeTitle}</h1><button class="btn" onclick="var h=document.documentElement;h.setAttribute('data-theme',h.getAttribute('data-theme')==='dark'?'light':'dark')">Toggle Theme</button></div><div class="chat">`;
    activeChat.messages.forEach((m) => {
      const safeRole = m.role === "user" ? "user" : "assistant";
      html += `<div class="msg ${safeRole}"><div class="role">${safeRole}</div><div class="content">`;
      if (m.image && isSafeImageSrc(m.image)) {
        html += `<img src="${escapeHtmlAttr(m.image)}" alt="Uploaded"/>`;
      }
      if (m.reasoning)
        html += `<div class="reasoning"><strong>Thought Process:</strong><br/>${formatMarkdownForExport(m.reasoning)}</div>`;
      if (m.content) html += `<div>${formatMarkdownForExport(m.content)}</div>`;
      m.generatedImages?.forEach((url) => {
        if (isSafeImageSrc(url)) {
          html += `<img src="${escapeHtmlAttr(url)}" alt="Generated"/>`;
        }
      });
      html += "</div></div>";
    });
    html += "</div></body></html>";
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Chat_${activeChat.title.replace(/[^a-z0-9]/gi, "_")}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Transcript exported as HTML", "success");
  }

  /* ── Keyboard ── */
  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

  const sendDisabled =
    (inputText.trim() === "" && !attachedImage) || isWaiting;
  const modelConfig = MODELS[selectedModel];

  /* ═══════════════════════════════════════════════════════════════════════ */
  return (
    <div className="cb">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="cb-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Sidebar ── */}
      <aside className={`cb-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="cb-sidebar-header">
          <div className="cb-sidebar-top-row">
            <button type="button" className="cb-new-btn" onClick={createNewChat}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              New Chat
            </button>
            <button
              type="button"
              className="cb-icon-btn cb-mobile-only"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <X size={18} />
            </button>
          </div>
          <div className="cb-search-wrap">
            <Search size={14} className="cb-search-icon" />
            <input
              type="text"
              className="cb-search-input"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder="Search chats…"
              aria-label="Search chats"
            />
            {sidebarSearch && (
              <button
                type="button"
                className="cb-search-clear"
                onClick={() => setSidebarSearch("")}
                aria-label="Clear search"
              >
                <X size={12} />
              </button>
            )}
          </div>
        </div>

        <div className="cb-chat-list">
          {filteredChats.length === 0 ? (
            <div className="cb-chat-empty">No matching chats</div>
          ) : (
            filteredChats.map((c) => {
              const isActive = c.id === effectiveChatId;
              const isRenaming = renamingChatId === c.id;
              const isConfirming = confirmDeleteChatId === c.id;

              return (
                <div
                  key={c.id}
                  className={`cb-chat-row ${isActive ? "active" : ""}`}
                >
                  {isRenaming ? (
                    <div className="cb-rename-wrap">
                      <input
                        type="text"
                        className="cb-rename-input"
                        value={renameDraft}
                        onChange={(e) => setRenameDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRenameChat();
                          if (e.key === "Escape") setRenamingChatId(null);
                        }}
                        autoFocus
                        aria-label="Rename chat"
                      />
                      <button
                        type="button"
                        className="cb-row-icon-btn"
                        onClick={commitRenameChat}
                        aria-label="Save name"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        type="button"
                        className="cb-row-icon-btn"
                        onClick={() => setRenamingChatId(null)}
                        aria-label="Cancel rename"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : isConfirming ? (
                    <div className="cb-confirm-row">
                      <span className="cb-confirm-label">Delete?</span>
                      <button
                        type="button"
                        className="cb-confirm-yes"
                        onClick={() => deleteChatById(c.id)}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        className="cb-confirm-no"
                        onClick={() => setConfirmDeleteChatId(null)}
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="cb-chat-item"
                        onClick={() => switchChat(c.id)}
                        title={c.title}
                      >
                        {c.pinned && (
                          <Pin size={12} className="cb-pin-indicator" />
                        )}
                        <span className="cb-chat-title">{c.title}</span>
                      </button>
                      <div className="cb-chat-row-actions">
                        <button
                          type="button"
                          className={`cb-row-icon-btn ${c.pinned ? "is-pinned" : ""}`}
                          onClick={() => togglePinChat(c.id)}
                          title={c.pinned ? "Unpin chat" : "Pin chat"}
                          aria-label={c.pinned ? "Unpin chat" : "Pin chat"}
                        >
                          <Pin size={13} />
                        </button>
                        <button
                          type="button"
                          className="cb-row-icon-btn"
                          onClick={() => startRenameChat(c)}
                          title="Rename chat"
                          aria-label="Rename chat"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="cb-row-icon-btn cb-danger-hover"
                          onClick={() => setConfirmDeleteChatId(c.id)}
                          title="Delete chat"
                          aria-label="Delete chat"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="cb-sidebar-footer">
          <span className="cb-muted-xs">
            {chats.length} chat{chats.length !== 1 ? "s" : ""} · Stored locally
          </span>
        </div>
      </aside>

      {/* ── Main area ── */}
      <div className="cb-main">
        {/* Header */}
        <header className="cb-header">
          <div className="cb-header-left">
            <Link
              href="/apps"
              className="cb-icon-btn"
              title="Back to Apps"
              aria-label="Back to Apps"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </Link>
            <button
              type="button"
              className="cb-icon-btn cb-mobile-only"
              onClick={() => setSidebarOpen(true)}
              title="Open Menu"
              aria-label="Open chat sidebar"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="cb-model-area">
              <select
                className="cb-model-select"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                aria-label="Select AI model"
              >
                {MODEL_GROUPS.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.keys.map((k) => (
                      <option key={k} value={k}>
                        {MODELS[k].desc}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <div className="cb-model-meta-row">
                <span className="cb-model-desc">{modelConfig?.desc}</span>
                <span className="cb-header-telemetry">
                  <Activity size={11} />
                  {liveTelemetry?.streaming ? (
                    <>
                      <span className="cb-live-dot" />
                      <span>
                        {liveTelemetry.tokensPerSec ?? "—"} tok/s ·{" "}
                        {liveTelemetry.elapsedSec.toFixed(1)}s
                      </span>
                    </>
                  ) : (
                    <span>~{contextTokens} ctx tok</span>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="cb-header-right">
            <button
              type="button"
              className="cb-icon-btn"
              onClick={() => setKeysModalOpen(true)}
              title="Session API Keys (BYOK)"
              aria-label="Configure Session API Keys"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
              </svg>
            </button>
            <button
              type="button"
              className="cb-icon-btn"
              onClick={() => setSettingsOpen(true)}
              title="Model & Image Settings"
              aria-label="Model and image generation settings"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06A1.65 1.65 0 0 0 15 19.4a1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
            <button
              type="button"
              className="cb-icon-btn"
              onClick={exportChat}
              title="Export Chat"
              aria-label="Export chat transcript"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </button>
            {confirmHeaderDelete ? (
              <div className="cb-header-confirm">
                <button
                  type="button"
                  className="cb-confirm-yes"
                  onClick={() => deleteChatById(effectiveChatId)}
                >
                  Delete
                </button>
                <button
                  type="button"
                  className="cb-confirm-no"
                  onClick={() => setConfirmHeaderDelete(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="cb-icon-btn cb-danger-hover"
                onClick={() => setConfirmHeaderDelete(true)}
                title="Delete Chat"
                aria-label="Delete current chat"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                </svg>
              </button>
            )}
          </div>
        </header>

        {/* Chat messages */}
        <main className="cb-chat-box" ref={scrollRef}>
          <div className="cb-scroll">
            {(!activeChat || activeChat.messages.length === 0) && (
              <div className="cb-empty">
                <div className="cb-glow-icon">
                  <AiIcon />
                </div>
                <h2>How can I help you?</h2>
                <p>
                  Select a model above. Supports real-time streaming, GFM tables,
                  copyable code blocks, and KaTeX math. Use ⚙️ for system prompt,
                  temperature &amp; image settings.
                </p>
              </div>
            )}
            {activeChat?.messages.map((msg, i) => (
              <MessageBubble
                key={msg.id || `${effectiveChatId}-${i}`}
                message={msg}
                index={i}
                isStreaming={Boolean(msg.id && msg.id === streamingMsgId)}
                disabled={isWaiting}
                onCopy={handleCopyMessage}
                onRegenerate={handleRegenerateMessage}
                onEditResend={handleEditResend}
                onDelete={handleDeleteMessage}
                onOpenImage={handleOpenImage}
              />
            ))}
          </div>
        </main>

        {/* Input area */}
        <div className="cb-input-area">
          <div className="cb-input-container">
            {attachedImage && (
              <div className="cb-attachment">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={attachedImage} alt="Attached" />
                <button
                  type="button"
                  onClick={() => setAttachedImage(null)}
                  aria-label="Remove attachment"
                >
                  ×
                </button>
              </div>
            )}
            <div className="cb-input-wrap">
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                hidden
                onChange={handleFileSelect}
              />
              <button
                type="button"
                className="cb-icon-btn cb-upload-btn"
                onClick={() => fileInputRef.current?.click()}
                title="Attach Image (auto-compressed ≤1024px)"
                aria-label="Attach image"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
                </svg>
              </button>
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message AI..."
                aria-label="Message prompt"
                rows={1}
              />
              {isWaiting ? (
                <button
                  type="button"
                  className="cb-send-btn cb-stop-btn"
                  onClick={stopGenerating}
                  title="Stop Generating"
                  aria-label="Stop generating"
                >
                  <Square size={15} fill="currentColor" />
                </button>
              ) : (
                <button
                  type="button"
                  className="cb-send-btn"
                  disabled={sendDisabled}
                  onClick={sendMessage}
                  title="Send message"
                  aria-label="Send message"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="22" y1="2" x2="11" y2="13" />
                    <polygon points="22 2 15 22 11 13 2 9 22 2" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Session API Keys Modal (BYOK) ── */}
      {keysModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cb-keys-title"
          className="cb-modal"
          onClick={(e) => e.target === e.currentTarget && setKeysModalOpen(false)}
        >
          <div className="cb-modal-content">
            <div className="cb-modal-header">
              <h3 id="cb-keys-title">Session API Keys (BYOK)</h3>
              <button
                type="button"
                aria-label="Close API keys dialog"
                className="cb-close-btn"
                onClick={() => setKeysModalOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="cb-modal-body">
              <p className="cb-modal-note">
                Keys are stored strictly in browser <code>sessionStorage</code>{" "}
                for this tab session and are never embedded in site code or
                committed to git.
              </p>
              <div className="cb-form-group">
                <label htmlFor="cb-openrouter-key">OpenRouter API Key</label>
                <input
                  id="cb-openrouter-key"
                  type="password"
                  autoComplete="off"
                  value={openrouterKeyInput}
                  placeholder="sk-or-v1-..."
                  onChange={(e) => setOpenrouterKeyInput(e.target.value)}
                />
              </div>
              <div className="cb-form-group">
                <label htmlFor="cb-pixazo-key">
                  Pixazo Subscription Key (Image Models)
                </label>
                <input
                  id="cb-pixazo-key"
                  type="password"
                  autoComplete="off"
                  value={pixazoKeyInput}
                  placeholder="Optional Pixazo key..."
                  onChange={(e) => setPixazoKeyInput(e.target.value)}
                />
              </div>
              <div className="cb-flex-row cb-justify-end">
                <button
                  type="button"
                  className="cb-new-btn cb-btn-auto"
                  onClick={() => {
                    saveStoredApiKeys({
                      openrouterKey: openrouterKeyInput,
                      pixazoKey: pixazoKeyInput,
                    });
                    setKeysModalOpen(false);
                    notify("Session API keys saved", "success");
                  }}
                >
                  Save for Session
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Settings Modal (LLM Parameters + Pixazo Image Settings) ── */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cb-settings-title"
          className="cb-modal"
          onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}
        >
          <div className="cb-modal-content">
            <div className="cb-modal-header">
              <h3 id="cb-settings-title">Studio Settings</h3>
              <button
                type="button"
                aria-label="Close settings dialog"
                className="cb-close-btn"
                onClick={() => setSettingsOpen(false)}
              >
                ×
              </button>
            </div>

            <div className="cb-settings-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === "llm"}
                className={`cb-settings-tab ${settingsTab === "llm" ? "active" : ""}`}
                onClick={() => setSettingsTab("llm")}
              >
                Chat Model
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === "image"}
                className={`cb-settings-tab ${settingsTab === "image" ? "active" : ""}`}
                onClick={() => setSettingsTab("image")}
              >
                Image Gen (Pixazo)
              </button>
            </div>

            <div className="cb-modal-body">
              {settingsTab === "llm" ? (
                <>
                  <div className="cb-form-group">
                    <label htmlFor="cb-system-prompt">System Prompt</label>
                    <textarea
                      id="cb-system-prompt"
                      rows={4}
                      value={imageSettings.systemPrompt}
                      placeholder="e.g., You are a concise senior engineer who writes clean TypeScript."
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          systemPrompt: e.target.value,
                        }))
                      }
                    />
                    <small>
                      Prepended as the system message for OpenRouter requests.
                    </small>
                  </div>

                  <div className="cb-form-group">
                    <div className="cb-label-split">
                      <label htmlFor="cb-temperature">Temperature</label>
                      <span className="cb-mono-val">
                        {Number(imageSettings.temperature || 0).toFixed(2)}
                      </span>
                    </div>
                    <input
                      id="cb-temperature"
                      type="range"
                      min={0}
                      max={2}
                      step={0.05}
                      value={imageSettings.temperature}
                      className="cb-range"
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          temperature: e.target.value,
                        }))
                      }
                    />
                    <small>0.0 = focused &amp; deterministic · 1.0+ = creative</small>
                  </div>

                  <div className="cb-form-group">
                    <label htmlFor="cb-max-tokens">Max Tokens</label>
                    <input
                      id="cb-max-tokens"
                      type="number"
                      min={64}
                      max={32768}
                      step={64}
                      value={imageSettings.max_tokens}
                      placeholder="2048"
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          max_tokens: e.target.value,
                        }))
                      }
                    />
                    <small>Leave blank to use the model default.</small>
                  </div>
                </>
              ) : (
                <>
                  <div className="cb-form-group">
                    <label>Resolution (W × H)</label>
                    <div className="cb-flex-row">
                      <input
                        type="number"
                        value={imageSettings.width}
                        step={64}
                        onChange={(e) =>
                          setImageSettings((s) => ({
                            ...s,
                            width: e.target.value,
                          }))
                        }
                      />
                      <span>×</span>
                      <input
                        type="number"
                        value={imageSettings.height}
                        step={64}
                        onChange={(e) =>
                          setImageSettings((s) => ({
                            ...s,
                            height: e.target.value,
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="cb-form-group">
                    <label>Number of Steps (Flux = 4, SDXL = 20)</label>
                    <input
                      type="number"
                      value={imageSettings.num_steps}
                      min={1}
                      max={50}
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          num_steps: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="cb-form-group">
                    <label>Guidance Scale (SDXL / Inpaint only)</label>
                    <input
                      type="number"
                      value={imageSettings.guidance}
                      step={0.5}
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          guidance: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="cb-form-group">
                    <label>Seed (Random if blank)</label>
                    <input
                      type="number"
                      value={imageSettings.seed}
                      placeholder="e.g. 42"
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          seed: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="cb-form-group">
                    <label>Negative Prompt (SDXL / Inpaint only)</label>
                    <textarea
                      rows={2}
                      value={imageSettings.negative_prompt}
                      placeholder="Low-quality, blurry..."
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          negative_prompt: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="cb-form-group">
                    <label>Mask Image URL (Inpainting only)</label>
                    <input
                      type="text"
                      value={imageSettings.mask_url}
                      placeholder="https://.../mask.png"
                      onChange={(e) =>
                        setImageSettings((s) => ({
                          ...s,
                          mask_url: e.target.value,
                        }))
                      }
                    />
                    <small>For the base image, use the attach button.</small>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Image Lightbox ── */}
      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          alt={lightbox.alt}
          onClose={() => setLightbox(null)}
          onNotify={notify}
        />
      )}

      {/* ── Non-blocking Toasts ── */}
      <div className="cb-toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`cb-toast cb-toast-${t.type}`}>
            <span>{t.msg}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
