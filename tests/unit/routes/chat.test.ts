import { describe, it, expect, beforeEach, vi } from "vitest";
import express from "express";
import request from "supertest";
import chatRouter from "../../../server/routes/chat.js";

// Mock the services so we don't hit real providers or the filesystem
vi.mock("../../../server/services/config.js", () => ({
  getApiKey: vi.fn(),
  getProviderConfig: vi.fn(),
}));

vi.mock("../../../server/services/proxy.js", () => ({
  streamChat: vi.fn(),
}));

import { getApiKey, getProviderConfig } from "../../../server/services/config.js";
import { streamChat } from "../../../server/services/proxy.js";

const mockedGetApiKey = vi.mocked(getApiKey);
const mockedGetProviderConfig = vi.mocked(getProviderConfig);
const mockedStreamChat = vi.mocked(streamChat);

/**
 * Creates a minimal Express app with the chat router mounted.
 */
function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/chat", chatRouter);
  return app;
}

/**
 * Helper: creates an async generator that yields the given chunks.
 */
async function* fakeStream(chunks: string[]): AsyncIterable<string> {
  for (const chunk of chunks) {
    yield chunk;
  }
}

describe("Chat Routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------- Validation ----------

  describe("POST /api/chat/completions — validation", () => {
    it("returns 400 when provider is missing", async () => {
      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({ model: "gpt-4o", messages: [{ role: "user", content: "hi" }] });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("provider");
    });

    it("returns 400 when model is missing", async () => {
      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({ provider: "openrouter", messages: [{ role: "user", content: "hi" }] });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("model");
    });

    it("returns 400 when messages is missing", async () => {
      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({ provider: "openrouter", model: "gpt-4o" });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("messages");
    });

    it("returns 400 for invalid provider", async () => {
      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "invalid",
          model: "gpt-4o",
          messages: [{ role: "user", content: "hi" }],
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Provedor inválido");
    });

    it("returns 400 when messages is empty array", async () => {
      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "openrouter",
          model: "gpt-4o",
          messages: [],
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("array não-vazio");
    });

    it("returns 400 when openrouter has no API key configured", async () => {
      mockedGetApiKey.mockResolvedValue(null);

      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "openrouter",
          model: "openai/gpt-4o",
          messages: [{ role: "user", content: "hi" }],
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe("Provedor não configurado");
    });
  });

  // ---------- Successful streaming ----------

  describe("POST /api/chat/completions — streaming", () => {
    it("returns SSE headers and streams chunks for openrouter", async () => {
      mockedGetApiKey.mockResolvedValue("sk-or-key");
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "sk-or-key" });

      const chunks = [
        'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
        "data: [DONE]\n\n",
      ];
      mockedStreamChat.mockReturnValue(fakeStream(chunks) as any);

      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "openrouter",
          model: "openai/gpt-4o",
          messages: [{ role: "user", content: "Say hello" }],
        });

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("text/event-stream");
      expect(res.headers["cache-control"]).toBe("no-cache");
      expect(res.headers["connection"]).toBe("keep-alive");
      expect(res.text).toContain("Hello");
      expect(res.text).toContain("[DONE]");
    });

    it("allows ollama without API key", async () => {
      mockedGetApiKey.mockResolvedValue(null);
      mockedGetProviderConfig.mockResolvedValue({
        baseUrl: "http://localhost:11434",
      });

      const chunks = [
        'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n',
        "data: [DONE]\n\n",
      ];
      mockedStreamChat.mockReturnValue(fakeStream(chunks) as any);

      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "ollama",
          model: "llama3.2",
          messages: [{ role: "user", content: "Hello" }],
        });

      expect(res.status).toBe(200);
      expect(res.headers["content-type"]).toContain("text/event-stream");
      expect(res.text).toContain("Hi");
    });

    it("passes correct parameters to streamChat", async () => {
      mockedGetApiKey.mockResolvedValue("sk-or-key");
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "sk-or-key" });
      mockedStreamChat.mockReturnValue(fakeStream(["data: [DONE]\n\n"]) as any);

      const app = createApp();
      await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "openrouter",
          model: "openai/gpt-4o",
          messages: [{ role: "user", content: "test" }],
        });

      expect(mockedStreamChat).toHaveBeenCalledWith(
        expect.objectContaining({
          provider: "openrouter",
          model: "openai/gpt-4o",
          messages: [{ role: "user", content: "test" }],
          apiKey: "sk-or-key",
        })
      );
    });
  });

  // ---------- Error handling during streaming ----------

  describe("POST /api/chat/completions — error handling", () => {
    it("sends error event and [DONE] when streamChat throws", async () => {
      mockedGetApiKey.mockResolvedValue("sk-or-key");
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "sk-or-key" });

      // Create a generator that throws after yielding one chunk
      async function* failingStream(): AsyncIterable<string> {
        yield 'data: {"choices":[{"delta":{"content":"partial"}}]}\n\n';
        throw new Error("Connection lost");
      }
      mockedStreamChat.mockReturnValue(failingStream() as any);

      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "openrouter",
          model: "openai/gpt-4o",
          messages: [{ role: "user", content: "test" }],
        });

      expect(res.status).toBe(200);
      expect(res.text).toContain("partial");
      expect(res.text).toContain('"error":"Connection lost"');
      expect(res.text).toContain("[DONE]");
    });

    it("sends error event when streamChat throws immediately", async () => {
      mockedGetApiKey.mockResolvedValue("sk-or-key");
      mockedGetProviderConfig.mockResolvedValue({ apiKey: "sk-or-key" });

      async function* immediateFailStream(): AsyncIterable<string> {
        throw new Error("Invalid API key for openrouter");
      }
      mockedStreamChat.mockReturnValue(immediateFailStream() as any);

      const app = createApp();
      const res = await request(app)
        .post("/api/chat/completions")
        .send({
          provider: "openrouter",
          model: "openai/gpt-4o",
          messages: [{ role: "user", content: "test" }],
        });

      expect(res.status).toBe(200);
      expect(res.text).toContain('"error"');
      expect(res.text).toContain("[DONE]");
    });
  });
});
