import { Router, Request, Response } from "express";
import { getProviderConfig } from "../services/config.js";
import { fetchModels } from "../services/proxy.js";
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
 * GET /api/models/:provider
 * Lists available models from the specified provider.
 */
router.get("/:provider", async (req: Request, res: Response) => {
  const provider = parseProvider(req.params.provider as string);
  if (!provider) {
    res.status(400).json({ error: "Provedor inválido" });
    return;
  }

  try {
    const providerConfig = await getProviderConfig(provider);
    const models = await fetchModels({
      provider,
      apiKey: providerConfig.apiKey,
      baseUrl: providerConfig.baseUrl,
    });
    res.json({ models });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Erro desconhecido";

    if (message.includes("Invalid API key")) {
      res.status(401).json({ error: "Chave de API inválida" });
      return;
    }
    if (message.includes("Rate limit")) {
      res.status(429).json({ error: "Limite de requisições excedido" });
      return;
    }
    if (message.includes("Failed to connect")) {
      res.status(502).json({ error: "Provedor indisponível" });
      return;
    }

    res.status(500).json({ error: "Erro interno" });
  }
});

export default router;
