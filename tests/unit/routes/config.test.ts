import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { promises as fs } from "fs";
import path from "path";
import express from "express";
import request from "supertest";
import configRouter from "../../../server/routes/config.js";

const DATA_DIR = path.resolve("data");

async function cleanUp() {
  try {
    await fs.rm(DATA_DIR, { recursive: true, force: true });
  } catch {
    // ignore
  }
}

/**
 * Creates a minimal Express app with JSON parsing and the config router mounted.
 */
function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/config", configRouter);
  return app;
}

describe("Config Routes", () => {
  beforeEach(cleanUp);
  afterEach(cleanUp);

  // ---------- GET /api/config ----------

  describe("GET /api/config", () => {
    it("returns default config with no API keys configured", async () => {
      const app = createApp();
      const res = await request(app).get("/api/config");

      expect(res.status).toBe(200);
      expect(res.body.openrouter.apiKeyConfigured).toBe(false);
      expect(res.body.ollama.apiKeyConfigured).toBe(false);
      expect(res.body.ollama.baseUrl).toBe("http://localhost:11434");
    });

    it("does not expose raw API key values", async () => {
      const app = createApp();

      // First store a key
      await request(app)
        .put("/api/config/openrouter")
        .send({ apiKey: "sk-or-secret-123" });

      const res = await request(app).get("/api/config");

      expect(res.status).toBe(200);
      expect(res.body.openrouter.apiKeyConfigured).toBe(true);
      expect(JSON.stringify(res.body)).not.toContain("sk-or-secret-123");
    });
  });

  // ---------- PUT /api/config/:provider ----------

  describe("PUT /api/config/:provider", () => {
    it("returns 400 for invalid provider", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/invalid-provider")
        .send({ apiKey: "some-key" });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Provedor inválido");
    });

    it("updates openrouter config with valid apiKey", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/openrouter")
        .send({ apiKey: "sk-or-valid-key" });

      expect(res.status).toBe(200);
      expect(res.body.openrouter.apiKeyConfigured).toBe(true);
    });

    it("rejects openrouter update with missing apiKey", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/openrouter")
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Chave de API");
    });

    it("rejects openrouter update with empty apiKey", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/openrouter")
        .send({ apiKey: "   " });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Chave de API");
    });

    it("updates ollama config with valid baseUrl", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/ollama")
        .send({ baseUrl: "http://my-ollama:11434" });

      expect(res.status).toBe(200);
      expect(res.body.ollama.baseUrl).toBe("http://my-ollama:11434");
    });

    it("rejects ollama update with invalid baseUrl", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/ollama")
        .send({ baseUrl: "not-a-url" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("URL base inválida");
    });

    it("allows ollama update with optional apiKey", async () => {
      const app = createApp();
      const res = await request(app)
        .put("/api/config/ollama")
        .send({ baseUrl: "https://ollama-cloud.example.com", apiKey: "ollama-key" });

      expect(res.status).toBe(200);
      expect(res.body.ollama.apiKeyConfigured).toBe(true);
    });
  });

  // ---------- POST /api/config/:provider/verify ----------

  describe("POST /api/config/:provider/verify", () => {
    it("returns 400 for invalid provider", async () => {
      const app = createApp();
      const res = await request(app).post("/api/config/badprovider/verify");

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Provedor inválido");
    });

    it("returns verification result for a configured provider", async () => {
      const app = createApp();

      // The verify endpoint calls the real verifyConnection which tries to
      // fetch models. Since there's no real provider, it will return a failure
      // result (not throw), so we get a 200 with success: false.
      const res = await request(app).post("/api/config/ollama/verify");

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("success");
      expect(res.body).toHaveProperty("message");
      expect(typeof res.body.success).toBe("boolean");
    });
  });
});
