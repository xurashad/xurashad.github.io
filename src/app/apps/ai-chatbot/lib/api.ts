import { MODELS, type ChatMessage, type ImageSettings } from "./models";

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
      openrouterKey: typeof parsed.openrouterKey === "string" ? parsed.openrouterKey.trim() : "",
      pixazoKey: typeof parsed.pixazoKey === "string" ? parsed.pixazoKey.trim() : "",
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
      }),
    );
  } catch {
    // Ignore private-mode storage restrictions
  }
}

/* ─── Response type ───────────────────────────────────────────────────────── */
export interface AIResponse {
  content: string;
  reasoning: string | null;
  reasoning_details: unknown;
  generatedImages: string[];
}

/* ─── Universal fetch function ────────────────────────────────────────────── */
export async function fetchAIResponse(
  modelKey: string,
  chatMessages: ChatMessage[],
  settings: ImageSettings,
  keysOverride?: Partial<StoredApiKeys>,
): Promise<AIResponse> {
  const modelConfig = MODELS[modelKey];
  if (!modelConfig) throw new Error(`Unknown model: ${modelKey}`);
  const lastMsg = chatMessages[chatMessages.length - 1];
  const stored = getStoredApiKeys();
  const openrouterKey = (keysOverride?.openrouterKey ?? stored.openrouterKey).trim();
  const pixazoKey = (keysOverride?.pixazoKey ?? stored.pixazoKey).trim();

  /* ═══ PIXAZO (Image Gen) ═══ */
  if (modelConfig.provider === "pixazo") {
    if (!pixazoKey && !AI_PROXY_URL) {
      throw new Error(
        "Pixazo API key required. Click the Key button in the header to enter your own key for this browser session.",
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
          "Inpainting requires a base image — use the 📎 button to upload one.",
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
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        (data as { error?: string; message?: string }).error ||
          (data as { message?: string }).message ||
          `Pixazo API responded with ${res.status}`,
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

    return {
      content: `Generated with **${modelConfig.desc}**`,
      reasoning: null,
      reasoning_details: null,
      generatedImages: [imageUrl],
    };
  }

  /* ═══ OPENROUTER ═══ */
  if (!openrouterKey && !AI_PROXY_URL) {
    throw new Error(
      "OpenRouter API key required. Click the Key button in the header to add your own key for this browser session.",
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
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(
        data.error?.message || `OpenRouter API responded with ${res.status}`,
      );
    }
    const vector: unknown = data.data?.[0]?.embedding;
    if (!Array.isArray(vector) || vector.length === 0) {
      throw new Error("No embedding vector returned.");
    }

    return {
      content: `**Embedding Vector**\n\n\`[${(vector as number[]).slice(0, 10).map((n) => n.toFixed(5)).join(", ")}, ...]\`\n*(Length: ${vector.length})*`,
      reasoning: null,
      reasoning_details: null,
      generatedImages: [],
    };
  }

  /* ── Chat completion ── */
  const payload: Record<string, unknown> = {
    model: modelConfig.id,
    messages: chatMessages.map((msg) => {
      const m: Record<string, unknown> = { role: msg.role };
      if (msg.image && modelConfig.supportsVision) {
        m.content = [
          { type: "text", text: msg.content },
          { type: "image_url", image_url: { url: msg.image } },
        ];
      } else {
        m.content = msg.content || "";
      }
      if (msg.reasoning_details) {
        m.reasoning_details = msg.reasoning_details;
      }
      return m;
    }),
  };

  if (modelConfig.reasoning) payload.reasoning = { enabled: true };

  const endpoint = openrouterKey
    ? "https://openrouter.ai/api/v1/chat/completions"
    : `${AI_PROXY_URL}/openrouter/chat`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: openrouterHeaders,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) {
    throw new Error(
      data.error?.message || `OpenRouter API responded with ${res.status}`,
    );
  }

  const message = data.choices?.[0]?.message;
  if (!message) {
    throw new Error("Model returned an empty response.");
  }

  return {
    content: message.content || "",
    reasoning: message.reasoning || null,
    reasoning_details: message.reasoning_details || null,
    generatedImages: [],
  };
}
