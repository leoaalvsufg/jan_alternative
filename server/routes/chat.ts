import { Router, Request, Response } from "express";
import { getApiKey, getProviderConfig } from "../services/config.js";
import { streamChat } from "../services/proxy.js";
import { ProviderType } from "../types.js";

const router = Router();

const VALID_PROVIDERS: ProviderType[] = ["openrouter", "ollama"];

/**
 * Validates that the provider param is one of the supported providers.
 * Returns the typed provider or null if invalid.
 */
function parseProvider(param: string): ProviderType | null {
  if (VALID_PROVIDERS.includes(param as ProviderType)) {
    return param as ProviderType;
  }
  return null;
}

/**
 * POST /api/chat/completions
 * Proxies chat completion requests to the configured LLM provider with SSE streaming.
 */
router.post("/completions", async (req: Request, res: Response) => {
  const { provider: providerParam, model, messages } = req.body;

  // Validate required fields
  if (!providerParam || !model || !messages) {
    res.status(400).json({ error: "Campos obrigatórios: provider, model, messages" });
    return;
  }

  const provider = parseProvider(providerParam);
  if (!provider) {
    res.status(400).json({ error: "Provedor inválido" });
    return;
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Messages deve ser um array não-vazio" });
    return;
  }

  // Get API key — required for openrouter, optional for ollama
  const apiKey = await getApiKey(provider);
  if (provider === "openrouter" && !apiKey) {
    res.status(400).json({ error: "Provedor não configurado" });
    return;
  }

  // Get full provider config for baseUrl (ollama)
  const providerConfig = await getProviderConfig(provider);

  // Set SSE headers
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  // AbortController for cancellation when client disconnects
  const abortController = new AbortController();

  req.on("close", () => {
    abortController.abort();
  });

  try {
    const stream = streamChat({
      provider,
      model,
      messages,
      apiKey: apiKey ?? providerConfig.apiKey,
      baseUrl: providerConfig.baseUrl,
      signal: abortController.signal,
    });

    for await (const chunk of stream) {
      // If the client disconnected, stop writing
      if (res.writableEnded) break;
      res.write(chunk);
    }

    // Ensure the stream ends with [DONE] if not already sent by the provider
    if (!res.writableEnded) {
      res.end();
    }
  } catch (error: unknown) {
    // Don't try to write if the client already disconnected
    if (res.writableEnded) return;

    // If aborted (client disconnect), just end the response
    if (abortController.signal.aborted) {
      if (!res.writableEnded) {
        res.end();
      }
      return;
    }

    const message =
      error instanceof Error ? error.message : "Erro desconhecido";

    // Send error event followed by [DONE]
    res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
    res.write("data: [DONE]\n\n");
    res.end();
  }
});

export default router;
