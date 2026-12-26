import {
  MODELS,
  type ChatMessage,
  type ImageSettings,
  type StreamTelemetry,
} from "./models";

/* ─── BYOK Session Storage & Optional Proxy Configuration ─────────────────── */
const SESSION_KEYS_STORAGE = "observatory_ai_byok_keys";
const AI_PROXY_URL = (process.env.NEXT_PUBLIC_AI_PROXY_URL ?? "").trim();

export interface StoredApiKeys {
  openrouterKey: string;
  pixazoKey: string;
}

export function getStoredApiKeys(): StoredApiKeys {
  if (typeof window === "undefined") {
    return { openrouterKey: "", pixazoKey: "" };
  }
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEYS_STORAGE);
    if (!raw) return { openrouterKey: "", pixazoKey: "" };
    const parsed = JSON.parse(raw) as Partial<StoredApiKeys>;
    return {
      openrouterKey:
        typeof parsed.openrouterKey === "string"
          ? parsed.openrouterKey.trim()
          : "",
      pixazoKey:
        typeof parsed.pixazoKey === "string" ? parsed.pixazoKey.trim() : "",
    };
  } catch {
    return { openrouterKey: "", pixazoKey: "" };
  }
}

export function saveStoredApiKeys(keys: StoredApiKeys): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(
      SESSION_KEYS_STORAGE,
      JSON.stringify({
        openrouterKey: keys.openrouterKey.trim(),
        pixazoKey: keys.pixazoKey.trim(),
      })
    );
  } catch {
    // Ignore private-mode storage restrictions
  }
}

/* ─── Token estimation helper ─────────────────────────────────────────────── */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}

export function estimatePromptTokens(
  messages: ChatMessage[],
  systemPrompt?: string
): number {
  let total = systemPrompt?.trim() ? estimateTokens(systemPrompt.trim()) + 4 : 0;
  for (const m of messages) {
    total += 4 + estimateTokens(m.content || "");
    if (m.image) total += 256; // rough vision tile estimate
  }
  return total;
}

/* ─── Response & streaming types ──────────────────────────────────────────── */
export interface AIResponse {
  content: string;
  reasoning: string | null;
  reasoning_details: unknown;
  generatedImages: string[];
  telemetry: StreamTelemetry;
}

export interface StreamChunkUpdate {
  content: string;
  reasoning: string | null;
  reasoning_details: unknown;
  telemetry: StreamTelemetry;
}

export interface FetchAIOptions {
  signal?: AbortSignal;
  onChunk?: (update: StreamChunkUpdate) => void;
  keysOverride?: Partial<StoredApiKeys>;
}

/* ─── SSE Stream Parser Helper ────────────────────────────────────────────── */
function extractDeltaText(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object" && "text" in item) {
          const t = (item as { text?: unknown }).text;
          return typeof t === "string" ? t : "";
        }
        return "";
      })
      .join("");
  }
  return "";
}

/* ─── Universal fetch function (SSE streaming + JSON fallback) ───────────── */
export async function fetchAIResponse(
  modelKey: string,
  chatMessages: ChatMessage[],
  settings: ImageSettings,
  options?: FetchAIOptions
): Promise<AIResponse> {
  const modelConfig = MODELS[modelKey];
  if (!modelConfig) throw new Error(`Unknown model: ${modelKey}`);
  const lastMsg = chatMessages[chatMessages.length - 1];
  const stored = getStoredApiKeys();
  const openrouterKey = (
    options?.keysOverride?.openrouterKey ?? stored.openrouterKey
  ).trim();
  const pixazoKey = (
    options?.keysOverride?.pixazoKey ?? stored.pixazoKey
  ).trim();
  const signal = options?.signal;
  const onChunk = options?.onChunk;

  const startTime = performance.now();
  const promptTokens = estimatePromptTokens(
    chatMessages,
    settings.systemPrompt
  );

  /* ═══ PIXAZO (Image Gen) ═══ */
  if (modelConfig.provider === "pixazo") {
    if (!pixazoKey && !AI_PROXY_URL) {
      throw new Error(
        "Pixazo API key required. Click the Key button in the header to enter your own key for this browser session."
      );
    }

    const payload: Record<string, unknown> = {
      prompt: lastMsg.content,
      height: parseInt(settings.height, 10) || 1024,
      width: parseInt(settings.width, 10) || 1024,
      num_steps: parseInt(settings.num_steps, 10) || 20,
      seed: parseInt(settings.seed, 10) || Math.floor(Math.random() * 100000),
    };

    if (modelConfig.id === "flux-schnell") {
      payload.num_steps = parseInt(settings.num_steps, 10) || 4;
    }
    if (modelConfig.id === "sdxl" || modelConfig.id === "inpainting") {
      payload.negative_prompt = settings.negative_prompt || "";
      if (modelConfig.id === "sdxl") {
        payload.guidance_scale = parseFloat(settings.guidance) || 5;
      }
      if (modelConfig.id === "inpainting") {
        payload.guidance = parseFloat(settings.guidance) || 5;
      }
    }
    if (modelConfig.id === "inpainting") {
      if (!lastMsg.image) {
        throw new Error(
          "Inpainting requires a base image — use the attach button to upload one."
        );
      }
      payload.imageUrl = lastMsg.image;
      payload.maskUrl = settings.mask_url || "";
    }

    const endpoint = pixazoKey ? modelConfig.endpoint! : `${AI_PROXY_URL}/pixazo`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
    };
    if (pixazoKey) {
      headers["Ocp-Apim-Subscription-Key"] = pixazoKey;
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string; message?: string }).error ||
          (data as { message?: string }).message ||
          `Pixazo API responded with ${res.status}`
      );
    }
    if (data.error || data.message) {
      throw new Error(data.error || data.message);
    }

    const imageUrl =
      data.url ||
      data.image ||
      data.imageUrl ||
      data.output ||
      data.data?.[0]?.url;

    if (!imageUrl) {
      throw new Error("No image URL returned. Check API key / payload.");
    }

    const elapsedSec = (performance.now() - startTime) / 1000;
    const content = `Generated with **${modelConfig.desc}**`;
    return {
      content,
      reasoning: null,
      reasoning_details: null,
      generatedImages: [imageUrl],
      telemetry: {
        ttftMs: Math.round(elapsedSec * 1000),
        tokensPerSec: null,
        elapsedSec,
        promptTokens,
        outputTokens: estimateTokens(content),
        streaming: false,
      },
    };
  }

  /* ═══ OPENROUTER ═══ */
  if (!openrouterKey && !AI_PROXY_URL) {
    throw new Error(
      "OpenRouter API key required. Click the Key button in the header to add your own key for this browser session."
    );
  }

  const openrouterHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (openrouterKey) {
    openrouterHeaders.Authorization = `Bearer ${openrouterKey}`;
  }

  if (modelConfig.isEmbedding) {
    const inputContent: Record<string, unknown>[] = [
      { type: "text", text: lastMsg.content },
    ];
    if (lastMsg.image) {
      inputContent.push({
        type: "image_url",
        image_url: { url: lastMsg.image },
      });
    }

    const endpoint = openrouterKey
      ? "https://openrouter.ai/api/v1/embeddings"
      : `${AI_PROXY_URL}/openrouter/embeddings`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: openrouterHeaders,
      body: JSON.stringify({
        model: modelConfig.id,
        input: [{ content: inputContent }],
        encoding_format: "float",
      }),
      signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(
        data.error?.message || `OpenRouter API responded with ${res.status}`
      );
    }
    const vector: unknown = data.data?.[0]?.embedding;
    if (!Array.isArray(vector) || vector.length === 0) {
      throw new Error("No embedding vector returned.");
    }

    const elapsedSec = (performance.now() - startTime) / 1000;
    const content = `**Embedding Vector**\n\n\`[${(vector as number[])
      .slice(0, 10)
      .map((n) => n.toFixed(5))
      .join(", ")}, ...]\`\n*(Length: ${vector.length})*`;
    return {
      content,
      reasoning: null,
      reasoning_details: null,
      generatedImages: [],
      telemetry: {
        ttftMs: Math.round(elapsedSec * 1000),
        tokensPerSec: null,
        elapsedSec,
        promptTokens,
        outputTokens: estimateTokens(content),
        streaming: false,
      },
    };
  }

  /* ── Build Chat Completion Payload ── */
  const apiMessages: Record<string, unknown>[] = [];
  if (settings.systemPrompt?.trim()) {
    apiMessages.push({
      role: "system",
      content: settings.systemPrompt.trim(),
    });
  }
  for (const msg of chatMessages) {
    const m: Record<string, unknown> = { role: msg.role };
    if (msg.image && modelConfig.supportsVision) {
      m.content = [
        { type: "text", text: msg.content || "" },
        { type: "image_url", image_url: { url: msg.image } },
      ];
    } else {
      m.content = msg.content || "";
    }
    if (msg.reasoning_details) {
      m.reasoning_details = msg.reasoning_details;
    }
    apiMessages.push(m);
  }

  const parsedTemp = parseFloat(settings.temperature);
  const parsedMaxTokens = parseInt(settings.max_tokens, 10);

  const payload: Record<string, unknown> = {
    model: modelConfig.id,
    messages: apiMessages,
  };

  if (Number.isFinite(parsedTemp)) {
    payload.temperature = Math.max(0, Math.min(2, parsedTemp));
  }
  if (Number.isFinite(parsedMaxTokens) && parsedMaxTokens > 0) {
    payload.max_tokens = Math.min(32768, parsedMaxTokens);
  }
  if (modelConfig.reasoning) {
    payload.reasoning = { enabled: true };
  }
  if (onChunk) {
    payload.stream = true;
  }

  const endpoint = openrouterKey
    ? "https://openrouter.ai/api/v1/chat/completions"
    : `${AI_PROXY_URL}/openrouter/chat`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: openrouterHeaders,
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(
      errData.error?.message ||
        errData.message ||
        `OpenRouter API responded with ${res.status}`
    );
  }

  const contentType = res.headers.get("content-type") || "";
  const isEventStream =
    Boolean(onChunk) &&
    Boolean(res.body) &&
    contentType.toLowerCase().includes("text/event-stream");

  /* ── Real SSE Streaming Path ── */
  if (isEventStream && res.body) {
    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";
    let fullContent = "";
    let fullReasoning = "";
    let reasoningDetails: unknown = null;
    let ttftMs: number | null = null;
    let firstTokenTime: number | null = null;
    let receivedDone = false;

    const buildTelemetry = (streaming: boolean): StreamTelemetry => {
      const now = performance.now();
      const elapsedSec = Math.max(0.001, (now - startTime) / 1000);
      const outputTokens = estimateTokens(fullContent + fullReasoning);
      const genDuration = firstTokenTime
        ? Math.max(0.05, (now - firstTokenTime) / 1000)
        : elapsedSec;
      return {
        ttftMs,
        tokensPerSec:
          outputTokens > 0 ? Number((outputTokens / genDuration).toFixed(1)) : null,
        elapsedSec,
        promptTokens,
        outputTokens,
        streaming,
      };
    };

    try {
      while (!receivedDone) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() ?? "";

        let updated = false;
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line || line.startsWith(":")) continue;
          if (!line.startsWith("data:")) continue;

          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;
          if (payloadStr === "[DONE]") {
            receivedDone = true;
            break;
          }

          let parsed: Record<string, unknown>;
          try {
            parsed = JSON.parse(payloadStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (parsed.error && typeof parsed.error === "object") {
            const msg = (parsed.error as { message?: string }).message;
            throw new Error(msg || "Stream error from OpenRouter.");
          }

          const choices = parsed.choices as
            | Array<{
                delta?: Record<string, unknown>;
                message?: Record<string, unknown>;
              }>
            | undefined;
          const choice = choices?.[0];
          const delta = choice?.delta ?? choice?.message;
          if (!delta) continue;

          const contentChunk = extractDeltaText(delta.content);
          const reasoningChunk =
            extractDeltaText(delta.reasoning) ||
            extractDeltaText(delta.reasoning_content);

          if (delta.reasoning_details) {
            reasoningDetails = delta.reasoning_details;
          }

          if (contentChunk || reasoningChunk) {
            if (ttftMs === null) {
              firstTokenTime = performance.now();
              ttftMs = Math.round(firstTokenTime - startTime);
            }
            if (contentChunk) fullContent += contentChunk;
            if (reasoningChunk) fullReasoning += reasoningChunk;
            updated = true;
          }
        }

        if (updated && onChunk) {
          onChunk({
            content: fullContent,
            reasoning: fullReasoning || null,
            reasoning_details: reasoningDetails,
            telemetry: buildTelemetry(true),
          });
        }
      }

      // Process any trailing buffered line
      const trailing = buffer.trim();
      if (trailing.startsWith("data:")) {
        const payloadStr = trailing.slice(5).trim();
        if (payloadStr && payloadStr !== "[DONE]") {
          try {
            const parsed = JSON.parse(payloadStr) as {
              choices?: Array<{ delta?: Record<string, unknown> }>;
            };
            const delta = parsed.choices?.[0]?.delta;
            if (delta) {
              fullContent += extractDeltaText(delta.content);
              fullReasoning +=
                extractDeltaText(delta.reasoning) ||
                extractDeltaText(delta.reasoning_content);
            }
          } catch {
            // ignore trailing fragment
          }
        }
      }
    } finally {
      reader.releaseLock();
    }

    const finalTelemetry = buildTelemetry(false);
    if (!fullContent && !fullReasoning) {
      throw new Error("Model returned an empty stream.");
    }
    return {
      content: fullContent,
      reasoning: fullReasoning || null,
      reasoning_details: reasoningDetails,
      generatedImages: [],
      telemetry: finalTelemetry,
    };
  }

  /* ── Graceful JSON Fallback ── */
  const data = await res.json().catch(() => ({}));
  if (data.error) {
    throw new Error(
      data.error?.message || `OpenRouter API responded with ${res.status}`
    );
  }

  const message = data.choices?.[0]?.message;
  if (!message) {
    throw new Error("Model returned an empty response.");
  }

  const elapsedSec = Math.max(0.001, (performance.now() - startTime) / 1000);
  const content = extractDeltaText(message.content);
  const reasoning =
    extractDeltaText(message.reasoning) ||
    extractDeltaText(message.reasoning_content) ||
    null;
  const outputTokens = estimateTokens(content + (reasoning || ""));
  const usagePrompt =
    typeof data.usage?.prompt_tokens === "number"
      ? data.usage.prompt_tokens
      : promptTokens;
  const usageOutput =
    typeof data.usage?.completion_tokens === "number"
      ? data.usage.completion_tokens
      : outputTokens;

  const telemetry: StreamTelemetry = {
    ttftMs: Math.round(elapsedSec * 1000),
    tokensPerSec:
      usageOutput > 0
        ? Number((usageOutput / elapsedSec).toFixed(1))
        : null,
    elapsedSec,
    promptTokens: usagePrompt,
    outputTokens: usageOutput,
    streaming: false,
  };

  if (onChunk) {
    onChunk({
      content,
      reasoning,
      reasoning_details: message.reasoning_details || null,
      telemetry,
    });
  }

  return {
    content,
    reasoning,
    reasoning_details: message.reasoning_details || null,
    generatedImages: [],
    telemetry,
  };
}
