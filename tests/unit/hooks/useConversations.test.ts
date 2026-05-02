import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useConversations } from "../../../src/hooks/useConversations";
import type { Conversation, ConversationMeta } from "../../../src/types";

// ---------------------------------------------------------------------------
// Mocks for API functions
// ---------------------------------------------------------------------------

const mockFetchConversations = vi.fn<() => Promise<ConversationMeta[]>>();
const mockApiCreateConversation = vi.fn<() => Promise<Conversation>>();
const mockFetchConversation = vi.fn<(id: string) => Promise<Conversation>>();
const mockApiDeleteConversation = vi.fn<(id: string) => Promise<void>>();

vi.mock("../../../src/services/api", () => ({
  fetchConversations: (...args: unknown[]) => mockFetchConversations(...(args as [])),
  createConversation: (...args: unknown[]) => mockApiCreateConversation(...(args as [])),
  fetchConversation: (...args: unknown[]) => mockFetchConversation(...(args as [string])),
  deleteConversation: (...args: unknown[]) => mockApiDeleteConversation(...(args as [string])),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const metaA: ConversationMeta = {
  id: "conv-a",
  title: "Conversa A",
  model: "gpt-4o",
  provider: "openrouter",
  updatedAt: "2024-01-15T10:00:00.000Z",
};

const metaB: ConversationMeta = {
  id: "conv-b",
  title: "Conversa B",
  model: "llama3",
  provider: "ollama",
  updatedAt: "2024-01-14T10:00:00.000Z",
};

const fullConversationA: Conversation = {
  id: "conv-a",
  title: "Conversa A",
  model: "gpt-4o",
  provider: "openrouter",
  messages: [
    { id: "msg-1", role: "user", content: "Olá", timestamp: "2024-01-15T10:00:00.000Z" },
  ],
  createdAt: "2024-01-15T10:00:00.000Z",
  updatedAt: "2024-01-15T10:00:00.000Z",
};

const newConversation: Conversation = {
  id: "conv-new",
  title: "Nova Conversa",
  model: "",
  provider: "openrouter",
  messages: [],
  createdAt: "2024-01-16T10:00:00.000Z",
  updatedAt: "2024-01-16T10:00:00.000Z",
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("useConversations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchConversations.mockResolvedValue([metaA, metaB]);
  });

  it("fetches conversations on mount", async () => {
    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockFetchConversations).toHaveBeenCalledOnce();
    expect(result.current.conversations).toEqual([metaA, metaB]);
    expect(result.current.activeConversation).toBeNull();
  });

  it("sets loading to true while fetching", async () => {
    let resolvePromise: (value: ConversationMeta[]) => void;
    mockFetchConversations.mockReturnValue(
      new Promise((resolve) => { resolvePromise = resolve; }),
    );

    const { result } = renderHook(() => useConversations());

    // Loading should be true while fetching
    expect(result.current.loading).toBe(true);

    await act(async () => {
      resolvePromise!([metaA]);
    });

    expect(result.current.loading).toBe(false);
  });

  it("creates a conversation, adds to list, and selects it", async () => {
    mockApiCreateConversation.mockResolvedValue(newConversation);

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.createConversation();
    });

    expect(mockApiCreateConversation).toHaveBeenCalledOnce();
    // New conversation should be prepended to the list
    expect(result.current.conversations[0].id).toBe("conv-new");
    expect(result.current.conversations).toHaveLength(3);
    // New conversation should be active
    expect(result.current.activeConversation).toEqual(newConversation);
  });

  it("selects a conversation by fetching full data", async () => {
    mockFetchConversation.mockResolvedValue(fullConversationA);

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.selectConversation("conv-a");
    });

    expect(mockFetchConversation).toHaveBeenCalledWith("conv-a");
    expect(result.current.activeConversation).toEqual(fullConversationA);
  });

  it("deletes a conversation and removes it from the list", async () => {
    mockApiDeleteConversation.mockResolvedValue(undefined);

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.deleteConversation("conv-a");
    });

    expect(mockApiDeleteConversation).toHaveBeenCalledWith("conv-a");
    expect(result.current.conversations).toHaveLength(1);
    expect(result.current.conversations[0].id).toBe("conv-b");
  });

  it("clears active conversation when the active one is deleted", async () => {
    mockApiDeleteConversation.mockResolvedValue(undefined);
    mockFetchConversation.mockResolvedValue(fullConversationA);

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // First select conv-a
    await act(async () => {
      await result.current.selectConversation("conv-a");
    });
    expect(result.current.activeConversation?.id).toBe("conv-a");

    // Now delete conv-a
    await act(async () => {
      await result.current.deleteConversation("conv-a");
    });

    expect(result.current.activeConversation).toBeNull();
  });

  it("does not clear active conversation when a different one is deleted", async () => {
    mockApiDeleteConversation.mockResolvedValue(undefined);
    mockFetchConversation.mockResolvedValue(fullConversationA);

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    // Select conv-a
    await act(async () => {
      await result.current.selectConversation("conv-a");
    });

    // Delete conv-b (not the active one)
    await act(async () => {
      await result.current.deleteConversation("conv-b");
    });

    expect(result.current.activeConversation?.id).toBe("conv-a");
    expect(result.current.conversations).toHaveLength(1);
  });

  it("refreshConversations re-fetches the list", async () => {
    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockFetchConversations).toHaveBeenCalledOnce();

    // Update mock to return different data
    mockFetchConversations.mockResolvedValue([metaB]);

    await act(async () => {
      await result.current.refreshConversations();
    });

    expect(mockFetchConversations).toHaveBeenCalledTimes(2);
    expect(result.current.conversations).toEqual([metaB]);
  });

  it("handles fetch error gracefully on mount", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetchConversations.mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.conversations).toEqual([]);
    expect(consoleSpy).toHaveBeenCalledWith(
      "Erro ao buscar conversas:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  it("handles create error gracefully", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockApiCreateConversation.mockRejectedValue(new Error("Create failed"));

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.createConversation();
    });

    // List should remain unchanged
    expect(result.current.conversations).toEqual([metaA, metaB]);
    expect(consoleSpy).toHaveBeenCalledWith(
      "Erro ao criar conversa:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  it("handles delete error gracefully", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockApiDeleteConversation.mockRejectedValue(new Error("Delete failed"));

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.deleteConversation("conv-a");
    });

    // List should remain unchanged
    expect(result.current.conversations).toHaveLength(2);
    expect(consoleSpy).toHaveBeenCalledWith(
      "Erro ao excluir conversa:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  it("handles select error gracefully", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetchConversation.mockRejectedValue(new Error("Not found"));

    const { result } = renderHook(() => useConversations());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.selectConversation("nonexistent");
    });

    expect(result.current.activeConversation).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(
      "Erro ao selecionar conversa:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });
});
