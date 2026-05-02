import { describe, it, expect } from "vitest";
import { parseSSEChunk, groupModelsByProvider } from "../../../src/services/api";
import type { ModelInfo } from "../../../src/types";

// ---------------------------------------------------------------------------
// parseSSEChunk
// ---------------------------------------------------------------------------

describe("parseSSEChunk", () => {
  it("extracts content from a standard OpenAI delta chunk", () => {
    const line =
      'data: {"choices":[{"delta":{"content":"Hello"}}]}';
    const result = parseSSEChunk(line);
    expect(result).toEqual({ content: "Hello" });
  });

  it("returns { done: true } for [DONE] signal", () => {
    expect(parseSSEChunk("data: [DONE]")).toEqual({ done: true });
  });

  it("returns { error } for error events", () => {
    const line = 'data: {"error":"Chave de API inválida"}';
    const result = parseSSEChunk(line);
    expect(result).toEqual({ error: "Chave de API inválida" });
  });

  it("returns null for empty lines", () => {
    expect(parseSSEChunk("")).toBeNull();
    expect(parseSSEChunk("   ")).toBeNull();
  });

  it("returns null for SSE comment lines", () => {
    expect(parseSSEChunk(": keep-alive")).toBeNull();
  });

  it("returns null for non-data lines", () => {
    expect(parseSSEChunk("event: message")).toBeNull();
    expect(parseSSEChunk("id: 123")).toBeNull();
  });

  it("returns null for role-only delta (no content)", () => {
    const line = 'data: {"choices":[{"delta":{"role":"assistant"}}]}';
    expect(parseSSEChunk(line)).toBeNull();
  });

  it("returns null for malformed JSON", () => {
    expect(parseSSEChunk("data: {invalid json}")).toBeNull();
  });

  it("handles content with special characters", () => {
    const line =
      'data: {"choices":[{"delta":{"content":"olá\\nmundo"}}]}';
    const result = parseSSEChunk(line);
    expect(result).toEqual({ content: "olá\nmundo" });
  });

  it("handles data: with extra whitespace", () => {
    const line =
      'data:   {"choices":[{"delta":{"content":"ok"}}]}';
    const result = parseSSEChunk(line);
    expect(result).toEqual({ content: "ok" });
  });
});

// ---------------------------------------------------------------------------
// groupModelsByProvider
// ---------------------------------------------------------------------------

describe("groupModelsByProvider", () => {
  it("groups models by their provider field", () => {
    const models: ModelInfo[] = [
      { id: "gpt-4o", name: "GPT-4o", provider: "openrouter" },
      { id: "llama3", name: "Llama 3", provider: "ollama" },
      { id: "claude-3", name: "Claude 3", provider: "openrouter" },
    ];

    const groups = groupModelsByProvider(models);

    expect(Object.keys(groups)).toHaveLength(2);
    expect(groups["openrouter"]).toHaveLength(2);
    expect(groups["ollama"]).toHaveLength(1);
    expect(groups["openrouter"]![0].id).toBe("gpt-4o");
    expect(groups["openrouter"]![1].id).toBe("claude-3");
    expect(groups["ollama"]![0].id).toBe("llama3");
  });

  it("returns empty object for empty input", () => {
    expect(groupModelsByProvider([])).toEqual({});
  });

  it("handles single provider", () => {
    const models: ModelInfo[] = [
      { id: "m1", name: "Model 1", provider: "ollama" },
      { id: "m2", name: "Model 2", provider: "ollama" },
    ];

    const groups = groupModelsByProvider(models);
    expect(Object.keys(groups)).toHaveLength(1);
    expect(groups["ollama"]).toHaveLength(2);
  });
});
