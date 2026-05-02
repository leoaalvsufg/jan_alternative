import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useModels } from "../../../src/hooks/useModels";
import type { ModelInfo, ProviderType } from "../../../src/types";

// ---------------------------------------------------------------------------
// Mocks for API functions
// ---------------------------------------------------------------------------

const mockFetchModels = vi.fn<(provider: ProviderType) => Promise<ModelInfo[]>>();

vi.mock("../../../src/services/api", () => ({
  fetchModels: (...args: unknown[]) => mockFetchModels(...(args as [ProviderType])),
  groupModelsByProvider: (models: ModelInfo[]) => {
    const groups: Record<string, ModelInfo[]> = {};
    for (const model of models) {
      if (!groups[model.provider]) {
        groups[model.provider] = [];
      }
      groups[model.provider].push(model);
    }
    return groups;
  },
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const openrouterModels: ModelInfo[] = [
  { id: "openai/gpt-4o", name: "GPT-4o", provider: "openrouter" },
  { id: "anthropic/claude-3", name: "Claude 3", provider: "openrouter" },
];

const ollamaModels: ModelInfo[] = [
  { id: "llama3", name: "Llama 3", provider: "ollama" },
];

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("useModels", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts with empty state", () => {
    const { result } = renderHook(() => useModels());

    expect(result.current.models).toEqual([]);
    expect(result.current.groupedModels).toEqual({});
    expect(result.current.selectedModel).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it("loadModels fetches models for a specific provider", async () => {
    mockFetchModels.mockResolvedValue(openrouterModels);

    const { result } = renderHook(() => useModels());

    await act(async () => {
      await result.current.loadModels("openrouter");
    });

    expect(mockFetchModels).toHaveBeenCalledWith("openrouter");
    expect(result.current.models).toEqual(openrouterModels);
    expect(result.current.groupedModels).toEqual({
      openrouter: openrouterModels,
    });
    expect(result.current.loading).toBe(false);
  });

  it("loadModels merges models from different providers", async () => {
    mockFetchModels.mockResolvedValueOnce(openrouterModels);

    const { result } = renderHook(() => useModels());

    // Load openrouter models first
    await act(async () => {
      await result.current.loadModels("openrouter");
    });

    expect(result.current.models).toHaveLength(2);

    // Now load ollama models
    mockFetchModels.mockResolvedValueOnce(ollamaModels);

    await act(async () => {
      await result.current.loadModels("ollama");
    });

    expect(result.current.models).toHaveLength(3);
    expect(result.current.groupedModels).toEqual({
      openrouter: openrouterModels,
      ollama: ollamaModels,
    });
  });

  it("loadModels replaces models from the same provider", async () => {
    mockFetchModels.mockResolvedValueOnce(openrouterModels);

    const { result } = renderHook(() => useModels());

    await act(async () => {
      await result.current.loadModels("openrouter");
    });

    expect(result.current.models).toHaveLength(2);

    // Load openrouter again with different models
    const newModels: ModelInfo[] = [
      { id: "openai/gpt-4o-mini", name: "GPT-4o Mini", provider: "openrouter" },
    ];
    mockFetchModels.mockResolvedValueOnce(newModels);

    await act(async () => {
      await result.current.loadModels("openrouter");
    });

    expect(result.current.models).toHaveLength(1);
    expect(result.current.models[0].id).toBe("openai/gpt-4o-mini");
  });

  it("loadAllModels fetches from all providers", async () => {
    mockFetchModels.mockImplementation(async (provider: ProviderType) => {
      if (provider === "openrouter") return openrouterModels;
      if (provider === "ollama") return ollamaModels;
      return [];
    });

    const { result } = renderHook(() => useModels());

    await act(async () => {
      await result.current.loadAllModels();
    });

    expect(mockFetchModels).toHaveBeenCalledTimes(2);
    expect(result.current.models).toHaveLength(3);
    expect(result.current.groupedModels).toEqual({
      openrouter: openrouterModels,
      ollama: ollamaModels,
    });
  });

  it("loadAllModels handles partial failures gracefully", async () => {
    mockFetchModels.mockImplementation(async (provider: ProviderType) => {
      if (provider === "openrouter") return openrouterModels;
      throw new Error("Ollama not configured");
    });

    const { result } = renderHook(() => useModels());

    await act(async () => {
      await result.current.loadAllModels();
    });

    // Should still have openrouter models despite ollama failure
    expect(result.current.models).toEqual(openrouterModels);
    expect(result.current.loading).toBe(false);
  });

  it("selectModel sets the selected model", () => {
    const { result } = renderHook(() => useModels());

    act(() => {
      result.current.selectModel("openai/gpt-4o", "openrouter");
    });

    expect(result.current.selectedModel).toEqual({
      model: "openai/gpt-4o",
      provider: "openrouter",
    });
  });

  it("handles loadModels error gracefully", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetchModels.mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useModels());

    await act(async () => {
      await result.current.loadModels("openrouter");
    });

    expect(result.current.models).toEqual([]);
    expect(result.current.loading).toBe(false);
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("sets loading to true while fetching", async () => {
    let resolvePromise: (value: ModelInfo[]) => void;
    mockFetchModels.mockReturnValue(
      new Promise((resolve) => { resolvePromise = resolve; }),
    );

    const { result } = renderHook(() => useModels());

    let loadPromise: Promise<void>;
    act(() => {
      loadPromise = result.current.loadModels("openrouter");
    });

    expect(result.current.loading).toBe(true);

    await act(async () => {
      resolvePromise!(openrouterModels);
      await loadPromise!;
    });

    expect(result.current.loading).toBe(false);
  });
});
