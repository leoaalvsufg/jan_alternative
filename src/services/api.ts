/**
 * Cliente HTTP para comunicação com o backend — LLM Chat Web
 *
 * Todas as chamadas usam URLs relativas (/api/...) pois o Vite
 * faz proxy para o backend em desenvolvimento.
 */

import type {
  AppConfig,
  ProviderType,
  ProviderConfig,
  ModelInfo,
  Conversation,
  ConversationMeta,
  ChatMessage,
} from "../types";

// ---------------------------------------------------------------------------
// Config API
// ---------------------------------------------------------------------------

/** GET /api/config — retorna configurações públicas (sem valores de chaves). */
export async function fetchConfig(): Promise<AppConfig> {
  const res = await fetch("/api/config");
  if (!res.ok) {
    throw new Error(`Erro ao buscar configuração: ${res.status}`);
  }
  return res.json();
}

/** PUT /api/config/:provider — atualiza configuração de um provedor. */
export async function updateProviderConfig(
  provider: ProviderType,
  config: Partial<ProviderConfig>,
): Promise<AppConfig> {
  const res = await fetch(`/api/config/${provider}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ao atualizar configuração: ${res.status}`);
  }
  return res.json();
}

/** POST /api/config/:provider/verify — testa conexão com o provedor. */
export async function verifyConnection(
  provider: ProviderType,
): Promise<{ success: boolean; message: string; modelCount?: number }> {
  const res = await fetch(`/api/config/${provider}/verify`, {
    method: "POST",
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ao verificar conexão: ${res.status}`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// Models API
// ---------------------------------------------------------------------------

/** GET /api/models/:provider — lista modelos disponíveis de um provedor. */
export async function fetchModels(
  provider: ProviderType,
): Promise<ModelInfo[]> {
  const res = await fetch(`/api/models/${provider}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ao buscar modelos: ${res.status}`);
  }
  const data = await res.json();
  return data.models;
}

// ---------------------------------------------------------------------------
// Conversations API
// ---------------------------------------------------------------------------

/** GET /api/conversations — lista metadados de todas as conversas. */
export async function fetchConversations(): Promise<ConversationMeta[]> {
  const res = await fetch("/api/conversations");
  if (!res.ok) {
    throw new Error(`Erro ao buscar conversas: ${res.status}`);
  }
  return res.json();
}

/** POST /api/conversations — cria uma nova conversa vazia. */
export async function createConversation(): Promise<Conversation> {
  const res = await fetch("/api/conversations", { method: "POST" });
  if (!res.ok) {
    throw new Error(`Erro ao criar conversa: ${res.status}`);
  }
  return res.json();
}

/** GET /api/conversations/:id — retorna conversa completa com mensagens. */
export async function fetchConversation(id: string): Promise<Conversation> {
  const res = await fetch(`/api/conversations/${id}`);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ao buscar conversa: ${res.status}`);
  }
  return res.json();
}

/** PUT /api/conversations/:id — atualiza uma conversa existente. */
export async function updateConversation(
  id: string,
  data: Partial<Conversation>,
): Promise<Conversation> {
  const res = await fetch(`/api/conversations/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ao atualizar conversa: ${res.status}`);
  }
  return res.json();
}

/** DELETE /api/conversations/:id — remove uma conversa. */
export async function deleteConversation(id: string): Promise<void> {
  const res = await fetch(`/api/conversations/${id}`, { method: "DELETE" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Erro ao excluir conversa: ${res.status}`);
  }
}

// ---------------------------------------------------------------------------
// Chat API — SSE Streaming
// ---------------------------------------------------------------------------

/** Parâmetros para iniciar um streaming de chat. */
export interface StreamChatParams {
  provider: ProviderType;
  model: string;
  messages: Array<{ role: ChatMessage["role"]; content: string }>;
}

/**
 * Faz o parse de uma linha SSE (`data: ...`) e retorna o token de conteúdo
 * extraído, ou `null` se a linha não contiver conteúdo relevante.
 *
 * Retorna `{ done: true }` quando recebe `data: [DONE]`.
 * Retorna `{ error: string }` quando recebe um evento de erro.
 * Retorna `{ content: string }` quando recebe um token de conteúdo.
 * Retorna `null` para linhas vazias ou sem dados relevantes.
 */
export function parseSSEChunk(
  line: string,
): { content: string } | { done: true } | { error: string } | null {
  // Ignore empty lines and comments
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith(":")) {
    return null;
  }

  // Only process "data:" lines
  if (!trimmed.startsWith("data:")) {
    return null;
  }

  const payload = trimmed.slice("data:".length).trim();

  // End-of-stream signal
  if (payload === "[DONE]") {
    return { done: true };
  }

  // Try to parse JSON payload
  try {
    const json = JSON.parse(payload);

    // Error event
    if (json.error) {
      return { error: json.error };
    }

    // Standard OpenAI-compatible delta format
    const delta = json.choices?.[0]?.delta;
    if (delta?.content) {
      return { content: delta.content };
    }

    // No content in this chunk (e.g. role-only delta)
    return null;
  } catch {
    // Malformed JSON — ignore the chunk per design spec
    return null;
  }
}

/**
 * Inicia um streaming de chat via SSE (POST /api/chat/completions).
 *
 * @param params   - Provedor, modelo e mensagens.
 * @param onChunk  - Callback chamado para cada token de conteúdo recebido.
 * @param onDone   - Callback chamado quando o streaming termina.
 * @param onError  - Callback chamado quando ocorre um erro.
 * @param signal   - AbortSignal opcional para cancelamento.
 */
export async function streamChatCompletion(
  params: StreamChatParams,
  onChunk: (content: string) => void,
  onDone: () => void,
  onError: (error: string) => void,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;

  try {
    response = await fetch("/api/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal,
    });
  } catch (err: unknown) {
    // Abort is not an error from the user's perspective
    if (signal?.aborted) {
      onDone();
      return;
    }
    onError(
      err instanceof Error
        ? err.message
        : "Não foi possível conectar ao servidor",
    );
    return;
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    onError(body.error ?? `Erro do servidor: ${response.status}`);
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    onError("Streaming não suportado pelo navegador");
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // SSE lines are separated by double newlines, but we process line-by-line
      const lines = buffer.split("\n");
      // Keep the last (possibly incomplete) line in the buffer
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const parsed = parseSSEChunk(line);
        if (!parsed) continue;

        if ("done" in parsed) {
          onDone();
          return;
        }
        if ("error" in parsed) {
          onError(parsed.error);
          return;
        }
        if ("content" in parsed) {
          onChunk(parsed.content);
        }
      }
    }

    // Process any remaining data in the buffer
    if (buffer.trim()) {
      const parsed = parseSSEChunk(buffer);
      if (parsed) {
        if ("done" in parsed) {
          onDone();
          return;
        }
        if ("error" in parsed) {
          onError(parsed.error);
          return;
        }
        if ("content" in parsed) {
          onChunk(parsed.content);
        }
      }
    }

    // If we reach here without a [DONE], still signal completion
    onDone();
  } catch (err: unknown) {
    if (signal?.aborted) {
      onDone();
      return;
    }
    onError(
      err instanceof Error ? err.message : "Erro durante streaming",
    );
  }
}

// ---------------------------------------------------------------------------
// Utility — Group models by provider
// ---------------------------------------------------------------------------

/** Agrupa uma lista de ModelInfo por provedor. */
export function groupModelsByProvider(
  models: ModelInfo[],
): Record<string, ModelInfo[]> {
  const groups: Record<string, ModelInfo[]> = {};

  for (const model of models) {
    if (!groups[model.provider]) {
      groups[model.provider] = [];
    }
    groups[model.provider].push(model);
  }

  return groups;
}
