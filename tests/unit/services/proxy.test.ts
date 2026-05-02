import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  buildRequestBody,
  streamChat,
  fetchModels,
  verifyConnection,
} from "../../../server/services/proxy.js";

describe("ProxyService", () => {
  // ---------- buildRequestBody ----------

  describe("buildRequestBody()", () => {
    it("generates a valid OpenAI Chat Completions body", () => {
      const result = buildRequestBody({
        model: "openai/gpt-4o",
        messages: [
          {
            id: "msg-1",
            role: "user",
            content: "Hello",
            timestamp: new Date().toISOString(),
          },
        ],
      });

      expect(result.model).toBe("openai/gpt-4o");
      expect(result.messages).toEqual([{ role: "user", content: "Hello" }]);
      expect(result.stream).toBe(true);
    });

    it("strips extra fields from messages (id, timestamp)", () => {
      const result = buildRequestBody({
        model: "llama3.2",
        messages: [
          {
            id: "msg-1",
            role: "system",
            content: "You are helpful",
            timestamp: "2024-01-01T00:00:00.000Z",
          },
          {
            id: "msg-2",
            role: "user",
            content: "Hi",
            timestamp: "2024-01-01T00:00:01.000Z",
          },
        ],
      });

      for (const msg of result.messages) {
        expect(Object.keys(msg)).toEqual(["role", "content"]);
      }
    });

    it("respects the stream parameter when explicitly set to false", () => {
      const result = buildRequestBody({
        model: "test-model",
        messages: [],
        stream: false,
      });

      expect(result.stream).toBe(false);
    });

    it("handles empty messages array", () => {
      const result = buildRequestBody({
        model: "test-model",
        messages: [],
      });

      expect(result.messages).toEqual([]);
      expect(result.model).toBe("test-model");
    });
  });

  // ---------- fetchModels ----------

  describe("fetchModels()", () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it("returns parsed models from OpenRouter", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            { id: "openai/gpt-4o", name: "GPT-4o" },
            { id: "anthropic/claude-3", name: "Claude 3" },
          ],
        }),
      });

      const models = await fetchModels({
        provider: "openrouter",
        apiKey: "sk-test",
      });

      expect(models).toHaveLength(2);
      expect(models[0]).toEqual({
        id: "openai/gpt-4o",
        name: "GPT-4o",
        provider: "openrouter",
      });
      expect(models[1]).toEqual({
        id: "anthropic/claude-3",
        name: "Claude 3",
        provider: "openrouter",
      });

      // Verify correct URL and headers for OpenRouter
      const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
        .calls[0];
      expect(call[0]).toBe("https://openrouter.ai/api/v1/models");
      expect(call[1].headers["Authorization"]).toBe("Bearer sk-test");
      expect(call[1].headers["HTTP-Referer"]).toBe("http://localhost:8090");
      expect(call[1].headers["X-OpenRouter-Title"]).toBe("LLM Chat Web");
    });

    it("returns parsed models from Ollama with custom base URL", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [{ id: "llama3.2", name: "Llama 3.2" }],
        }),
      });

      const models = await fetchModels({
        provider: "ollama",
        baseUrl: "http://my-ollama:11434",
      });

      expect(models).toHaveLength(1);
      expect(models[0]).toEqual({
        id: "llama3.2",
        name: "Llama 3.2",
        provider: "ollama",
      });

      const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
        .calls[0];
      expect(call[0]).toBe("http://my-ollama:11434/v1/models");
      // Ollama without apiKey should not have Authorization header
      expect(call[1].headers["Authorization"]).toBeUndefined();
    });

    it("uses default Ollama base URL when none provided", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ data: [] }),
      });

      await fetchModels({ provider: "ollama" });

      const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
        .calls[0];
      expect(call[0]).toBe("http://localhost:11434/v1/models");
    });

    it("uses model.id as name when name is missing", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [{ id: "some-model" }],
        }),
      });

      const models = await fetchModels({
        provider: "ollama",
        baseUrl: "http://localhost:11434",
      });

      expect(models[0].name).toBe("some-model");
    });

    it("throws on 401 with descriptive message", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
      });

      await expect(
        fetchModels({ provider: "openrouter", apiKey: "bad-key" })
      ).rejects.toThrow("Invalid API key for openrouter");
    });

    it("throws on network failure", async () => {
      globalThis.fetch = vi
        .fn()
        .mockRejectedValue(new Error("fetch failed"));

      await expect(
        fetchModels({ provider: "openrouter", apiKey: "key" })
      ).rejects.toThrow("Failed to connect to openrouter: fetch failed");
    });

    it("returns empty array when response has no data field", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({}),
      });

      const models = await fetchModels({ provider: "ollama" });
      expect(models).toEqual([]);
    });
  });

  // ---------- verifyConnection ----------

  describe("verifyConnection()", () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it("returns success with model count on successful connection", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: [
            { id: "model-1", name: "Model 1" },
            { id: "model-2", name: "Model 2" },
          ],
        }),
      });

      const result = await verifyConnection({
        provider: "openrouter",
        apiKey: "sk-test",
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe("Conexão bem-sucedida");
      expect(result.modelCount).toBe(2);
    });

    it("returns failure with error message on connection error", async () => {
      globalThis.fetch = vi
        .fn()
        .mockRejectedValue(new Error("Connection refused"));

      const result = await verifyConnection({
        provider: "ollama",
        baseUrl: "http://localhost:11434",
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("Failed to connect");
    });

    it("returns failure with descriptive message on 401", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
      });

      const result = await verifyConnection({
        provider: "openrouter",
        apiKey: "bad-key",
      });

      expect(result.success).toBe(false);
      expect(result.message).toContain("Invalid API key");
    });
  });

  // ---------- streamChat ----------

  describe("streamChat()", () => {
    const originalFetch = globalThis.fetch;

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    /**
     * Helper to create a ReadableStream from an array of string chunks.
     */
    function createMockStream(chunks: string[]): ReadableStream<Uint8Array> {
      const encoder = new TextEncoder();
      let index = 0;
      return new ReadableStream({
        pull(controller) {
          if (index < chunks.length) {
            controller.enqueue(encoder.encode(chunks[index]));
            index++;
          } else {
            controller.close();
          }
        },
      });
    }

    it("yields SSE chunks from a streaming response", async () => {
      const sseChunks = [
        'data: {"choices":[{"delta":{"content":"Hello"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":" world"}}]}\n\n',
        "data: [DONE]\n\n",
      ];

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: createMockStream(sseChunks),
      });

      const collected: string[] = [];
      for await (const chunk of streamChat({
        provider: "openrouter",
        model: "openai/gpt-4o",
        messages: [
          {
            id: "1",
            role: "user",
            content: "Hi",
            timestamp: new Date().toISOString(),
          },
        ],
        apiKey: "sk-test",
      })) {
        collected.push(chunk);
      }

      expect(collected).toHaveLength(3);
      expect(collected[0]).toContain("Hello");
      expect(collected[1]).toContain("world");
      expect(collected[2]).toContain("[DONE]");
    });

    it("sends correct URL and headers for OpenRouter", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: createMockStream(["data: [DONE]\n\n"]),
      });

      // Consume the iterator
      for await (const _ of streamChat({
        provider: "openrouter",
        model: "openai/gpt-4o",
        messages: [],
        apiKey: "sk-or-key",
      })) {
        // consume
      }

      const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
        .calls[0];
      expect(call[0]).toBe(
        "https://openrouter.ai/api/v1/chat/completions"
      );
      expect(call[1].headers["Authorization"]).toBe("Bearer sk-or-key");
      expect(call[1].headers["HTTP-Referer"]).toBe("http://localhost:8090");
      expect(call[1].headers["X-OpenRouter-Title"]).toBe("LLM Chat Web");
    });

    it("sends correct URL for Ollama with custom base URL", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: createMockStream(["data: [DONE]\n\n"]),
      });

      for await (const _ of streamChat({
        provider: "ollama",
        model: "llama3.2",
        messages: [],
        baseUrl: "http://my-ollama:11434",
      })) {
        // consume
      }

      const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock
        .calls[0];
      expect(call[0]).toBe(
        "http://my-ollama:11434/v1/chat/completions"
      );
    });

    it("throws on non-ok response", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        json: async () => ({ error: "Invalid key" }),
      });

      await expect(async () => {
        for await (const _ of streamChat({
          provider: "openrouter",
          model: "test",
          messages: [],
          apiKey: "bad",
        })) {
          // consume
        }
      }).rejects.toThrow("Invalid API key for openrouter");
    });

    it("throws on network failure", async () => {
      globalThis.fetch = vi
        .fn()
        .mockRejectedValue(new Error("Network error"));

      await expect(async () => {
        for await (const _ of streamChat({
          provider: "ollama",
          model: "test",
          messages: [],
        })) {
          // consume
        }
      }).rejects.toThrow("Failed to connect to ollama: Network error");
    });

    it("throws when response body is null", async () => {
      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: null,
      });

      await expect(async () => {
        for await (const _ of streamChat({
          provider: "openrouter",
          model: "test",
          messages: [],
          apiKey: "key",
        })) {
          // consume
        }
      }).rejects.toThrow("No response body from openrouter");
    });

    it("handles chunks split across multiple reads", async () => {
      // Simulate a chunk being split across two reads
      const part1 = 'data: {"choices":[{"delta":{"content":"He';
      const part2 =
        'llo"}}]}\n\ndata: {"choices":[{"delta":{"content":" world"}}]}\n\n';

      globalThis.fetch = vi.fn().mockResolvedValue({
        ok: true,
        body: createMockStream([part1, part2]),
      });

      const collected: string[] = [];
      for await (const chunk of streamChat({
        provider: "ollama",
        model: "llama3.2",
        messages: [],
      })) {
        collected.push(chunk);
      }

      expect(collected).toHaveLength(2);
      expect(collected[0]).toContain("Hello");
      expect(collected[1]).toContain("world");
    });
  });
});
