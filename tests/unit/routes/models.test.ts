import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import express from "express";
import request from "supertest";
import modelsRouter from "../../../server/routes/models.js";

// Mock the services so we don't hit real providers or the filesystem
vi.mock("../../../server/services/config.js", () => ({
  getProviderConfig: vi.fn(),
}));

vi.mock("../../../server/services/proxy.js", () => ({
  fetchModels: vi.fn(),
}));

import { getProviderConfig } from "../../../server/services/config.js";
import { fetchModels } from "../../../server/services/proxy.js";

const mockedGetProviderConfig = vi.mocked(getProviderConfig);
const mockedFetchModels = vi.mocked(fetchModels);

/**
 * Creates a minimal Express app with the models router mounted.
 */
function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/models", modelsRouter);
  return app;
}

describe("Models Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------- GET /api/models/:provider ----------

  describe("GET /api/models/:provider", () => {
    it("returns 400 for invalid provider", async () => {
      const app = createApp();
      const res = await request(app).get("/api/models/invalid-provider");

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Provedor inválido");
    });

    it("lists models from openrouter", async () => {
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "sk-or-key" });
      mockedFetchModels.mockResolvedValue([
        { id: "openai/gpt-4o", name: "GPT-4o", provider: "openrouter" },
        { id: "anthropic/claude-3", name: "Claude 3", provider: "openrouter" },
      ]);

      const app = createApp();
      const res = await request(app).get("/api/models/openrouter");

      expect(res.status).toBe(200);
      expect(res.body.models).toHaveLength(2);
      expect(res.body.models[0]).toEqual({
        id: "openai/gpt-4o",
        name: "GPT-4o",
        provider: "openrouter",
      });
      expect(mockedGetProviderConfig).toHaveBeenCalledWith("openrouter");
      expect(mockedFetchModels).toHaveBeenCalledWith({
        provider: "openrouter",
        apiKey: "sk-or-key",
        baseUrl: undefined,
      });
    });

    it("lists models from ollama", async () => {
      mockedGetProviderConfig.mockResolvedValue({
        baseUrl: "http://localhost:11434",
      });
      mockedFetchModels.mockResolvedValue([
        { id: "llama3.2", name: "llama3.2", provider: "ollama" },
      ]);

      const app = createApp();
      const res = await request(app).get("/api/models/ollama");

      expect(res.status).toBe(200);
      expect(res.body.models).toHaveLength(1);
      expect(res.body.models[0].provider).toBe("ollama");
      expect(mockedGetProviderConfig).toHaveBeenCalledWith("ollama");
      expect(mockedFetchModels).toHaveBeenCalledWith({
        provider: "ollama",
        apiKey: undefined,
        baseUrl: "http://localhost:11434",
      });
    });

    it("returns empty models array when provider has no models", async () => {
      mockedGetProviderConfig.mockResolvedValue({});
      mockedFetchModels.mockResolvedValue([]);

      const app = createApp();
      const res = await request(app).get("/api/models/openrouter");

      expect(res.status).toBe(200);
      expect(res.body.models).toEqual([]);
    });

    it("returns 401 when API key is invalid", async () => {
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "bad-key" });
      mockedFetchModels.mockRejectedValue(
        new Error("Invalid API key for openrouter")
      );

      const app = createApp();
      const res = await request(app).get("/api/models/openrouter");

      expect(res.status).toBe(401);
      expect(res.body.error).toBe("Chave de API inválida");
    });

    it("returns 429 when rate limited", async () => {
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "key" });
      mockedFetchModels.mockRejectedValue(
        new Error("Rate limit exceeded for openrouter")
      );

      const app = createApp();
      const res = await request(app).get("/api/models/openrouter");

      expect(res.status).toBe(429);
      expect(res.body.error).toBe("Limite de requisições excedido");
    });

    it("returns 502 when provider is unreachable", async () => {
      mockedGetProviderConfig.mockResolvedValue({
        baseUrl: "http://localhost:11434",
      });
      mockedFetchModels.mockRejectedValue(
        new Error("Failed to connect to ollama: fetch failed")
      );

      const app = createApp();
      const res = await request(app).get("/api/models/ollama");

      expect(res.status).toBe(502);
      expect(res.body.error).toBe("Provedor indisponível");
    });

    it("returns 500 for unexpected errors", async () => {
      mockedGetProviderConfig.mockResolvedValue({});
      mockedFetchModels.mockRejectedValue(new Error("Something unexpected"));

      const app = createApp();
      const res = await request(app).get("/api/models/openrouter");

      expect(res.status).toBe(500);
      expect(res.body.error).toBe("Erro interno");
    });
  });
});
