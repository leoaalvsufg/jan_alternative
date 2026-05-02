import { Router, Request, Response } from "express";
import {
  getConfig,
  updateProviderConfig,
  getProviderConfig,
} from "../services/config.js";
import { verifyConnection } from "../services/proxy.js";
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
 * Validates a string looks like a URL (has protocol + host at minimum).
 */
function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * GET /api/config
 * Returns public-safe configuration (no raw API key values).
 */
router.get("/", async (_req: Request, res: Response) => {
  try {
    const config = await getConfig();
    res.json(config);
  } catch {
    res.status(500).json({ error: "Erro interno" });
  }
});

/**
 * PUT /api/config/:provider
 * Updates configuration for a specific provider with input validation.
 */
router.put("/:provider", async (req: Request, res: Response) => {
  const provider = parseProvider(req.params.provider as string);
  if (!provider) {
    res.status(400).json({ error: "Provedor inválido" });
    return;
  }

  const body = req.body;

  if (provider === "openrouter") {
    // OpenRouter requires a non-empty apiKey string
    if (typeof body.apiKey !== "string" || body.apiKey.trim().length === 0) {
      res.status(400).json({ error: "Chave de API é obrigatória para OpenRouter" });
      return;
    }
    await updateProviderConfig(provider, { apiKey: body.apiKey });
  } else if (provider === "ollama") {
    // Ollama requires a valid baseUrl; apiKey is optional
    if (body.baseUrl !== undefined) {
      if (typeof body.baseUrl !== "string" || !isValidUrl(body.baseUrl)) {
        res.status(400).json({ error: "URL base inválida para Ollama" });
        return;
      }
    }
    const update: { baseUrl?: string; apiKey?: string } = {};
    if (body.baseUrl !== undefined) {
      update.baseUrl = body.baseUrl;
    }
    if (body.apiKey !== undefined) {
      update.apiKey = body.apiKey;
    }
    await updateProviderConfig(provider, update);
  }

  try {
    const config = await getConfig();
    res.json(config);
  } catch {
    res.status(500).json({ error: "Erro interno" });
  }
});

/**
 * POST /api/config/:provider/verify
 * Tests the connection to a provider and returns the result.
 */
router.post("/:provider/verify", async (req: Request, res: Response) => {
  const provider = parseProvider(req.params.provider as string);
  if (!provider) {
    res.status(400).json({ error: "Provedor inválido" });
    return;
  }

  try {
    const providerConfig = await getProviderConfig(provider);
    const result = await verifyConnection({
      provider,
      apiKey: providerConfig.apiKey,
      baseUrl: providerConfig.baseUrl,
    });
    res.json(result);
  } catch {
    res.status(500).json({ error: "Erro interno" });
  }
});

export default router;
