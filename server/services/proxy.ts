import { ChatMessage, ModelInfo, ProviderType } from "../types.js";

/** Base URLs for each provider */
const OPENROUTER_BASE_URL = "https://openrouter.ai/api";
const DEFAULT_OLLAMA_BASE_URL = "http://localhost:11434";

/** Application identification headers for OpenRouter */
const OPENROUTER_REFERER = "http://localhost:8090";
const OPENROUTER_TITLE = "LLM Chat Web";

/**
 * Resolves the base URL for a given provider.
 */
function resolveBaseUrl(
  provider: ProviderType,
  baseUrl?: string
): string {
  if (provider === "openrouter") {
    return OPENROUTER_BASE_URL;
  }
  return baseUrl || DEFAULT_OLLAMA_BASE_URL;
}

/**
 * Builds the request body in OpenAI Chat Completions format.
 * Exported for testing (Property 3).
 */
export function buildRequestBody(params: {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
}): {
  model: string;
  messages: Array<{ role: string; content: string }>;
  stream: boolean;
} {
  return {
    model: params.model,
    messages: params.messages.map((m) => ({
      role: m.role,
      content: m.content,
    })),
    stream: params.stream ?? true,
  };
}

/**
 * Builds the HTTP headers for a request to the given provider.
 */
function buildHeaders(
  provider: ProviderType,
  apiKey?: string
): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (provider === "openrouter") {
    if (apiKey) {
      headers["Authorization"] = `Bearer ${apiKey}`;
    }
    headers["HTTP-Referer"] = OPENROUTER_REFERER;
    headers["X-OpenRouter-Title"] = OPENROUTER_TITLE;
  } else if (provider === "ollama" && apiKey) {
    headers["Authorization"] = `Bearer ${apiKey}`;
  }

  return headers;
}

/**
 * Streams chat completions from the specified LLM provider.
 * Returns an AsyncIterable<string> that yields raw SSE chunks
 * (e.g. "data: {...}\n\n").
 */
export async function* streamChat(params: {
  provider: ProviderType;
  model: string;
  messages: ChatMessage[];
  apiKey?: string;
  baseUrl?: string;
  signal?: AbortSignal;
}): AsyncIterable<string> {
  const base = resolveBaseUrl(params.provider, params.baseUrl);
  const url = `${base}/v1/chat/completions`;
  const body = buildRequestBody({
    model: params.model,
    messages: params.messages,
    stream: true,
  });
  const headers = buildHeaders(params.provider, params.apiKey);

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: params.signal,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Network request failed";
    throw new Error(`Failed to connect to ${params.provider}: ${message}`);
  }

  if (!response.ok) {
    let errorMessage: string;
    try {
      const errorBody = await response.json();
      errorMessage =
        (errorBody as Record<string, unknown>).error?.toString() ||
        (errorBody as Record<string, { message?: string }>).error?.message ||
        response.statusText;
    } catch {
      errorMessage = response.statusText;
    }

    if (response.status === 401) {
      throw new Error(`Invalid API key for ${params.provider}`);
    }
    if (response.status === 429) {
      throw new Error(`Rate limit exceeded for ${params.provider}`);
    }
    throw new Error(
      `${params.provider} API error (${response.status}): ${errorMessage}`
    );
  }

  if (!response.body) {
    throw new Error(`No response body from ${params.provider}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  try {
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Split on double newlines to extract complete SSE events
      const parts = buffer.split("\n\n");
      // Keep the last (potentially incomplete) part in the buffer
      buffer = parts.pop() || "";

      for (const part of parts) {
        const trimmed = part.trim();
        if (trimmed.length === 0) continue;
        // Yield the SSE chunk with the trailing double newline
        yield trimmed + "\n\n";
      }
    }

    // Flush any remaining data in the buffer
    if (buffer.trim().length > 0) {
      yield buffer.trim() + "\n\n";
    }
  } finally {
    reader.releaseLock();
  }
}

/**
 * Fetches the list of available models from the specified provider.
 */
export async function fetchModels(params: {
  provider: ProviderType;
  apiKey?: string;
  baseUrl?: string;
}): Promise<ModelInfo[]> {
  const base = resolveBaseUrl(params.provider, params.baseUrl);
  const url = `${base}/v1/models`;
  const headers = buildHeaders(params.provider, params.apiKey);

  let response: Response;
  try {
    response = await fetch(url, { method: "GET", headers });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Network request failed";
    throw new Error(`Failed to connect to ${params.provider}: ${message}`);
  }

  if (!response.ok) {
    if (response.status === 401) {
      throw new Error(`Invalid API key for ${params.provider}`);
    }
    throw new Error(
      `${params.provider} API error (${response.status}): ${response.statusText}`
    );
  }

  const data = (await response.json()) as {
    data?: Array<{ id: string; name?: string }>;
  };

  if (!data.data || !Array.isArray(data.data)) {
    return [];
  }

  return data.data.map((model) => ({
    id: model.id,
    name: model.name || model.id,
    provider: params.provider,
  }));
}

/**
 * Verifies the connection to a provider by attempting to fetch its model list.
 */
export async function verifyConnection(params: {
  provider: ProviderType;
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ success: boolean; message: string; modelCount?: number }> {
  try {
    const models = await fetchModels(params);
    return {
      success: true,
      message: "Conexão bem-sucedida",
      modelCount: models.length,
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro desconhecido";
    return {
      success: false,
      message,
    };
  }
}
