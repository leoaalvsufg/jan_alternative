import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useChat } from "../../../src/hooks/useChat";
import type { ChatMessage } from "../../../src/types";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock("uuid", () => ({
  v4: vi.fn(() => "mock-uuid"),
}));

const mockStreamChatCompletion = vi.fn();

vi.mock("../../../src/services/api", () => ({
  streamChatCompletion: (...args: unknown[]) => mockStreamChatCompletion(...args),
}));

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("useChat", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: stream completes immediately
    mockStreamChatCompletion.mockImplementation(
      async (_params: unknown, _onChunk: unknown, onDone: () => void) => {
        onDone();
      },
    );
  });

  it("starts with empty state", () => {
    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    expect(result.current.messages).toEqual([]);
    expect(result.current.isStreaming).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("sets error when provider is not set", async () => {
    const { result } = renderHook(() =>
      useChat({ provider: null, model: "gpt-4o" }),
    );

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(result.current.error).toBe(
      "Selecione um provedor e modelo antes de enviar mensagens.",
    );
    expect(result.current.messages).toEqual([]);
  });

  it("sets error when model is not set", async () => {
    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: null }),
    );

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(result.current.error).toBe(
      "Selecione um provedor e modelo antes de enviar mensagens.",
    );
  });

  it("sends a message and adds user + assistant messages", async () => {
    mockStreamChatCompletion.mockImplementation(
      async (
        _params: unknown,
        onChunk: (token: string) => void,
        onDone: () => void,
      ) => {
        onChunk("Hello ");
        onChunk("world!");
        onDone();
      },
    );

    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    await act(async () => {
      await result.current.sendMessage("Hi there");
    });

    expect(result.current.messages).toHaveLength(2);
    expect(result.current.messages[0].role).toBe("user");
    expect(result.current.messages[0].content).toBe("Hi there");
    expect(result.current.messages[1].role).toBe("assistant");
    expect(result.current.messages[1].content).toBe("Hello world!");
    expect(result.current.isStreaming).toBe(false);
  });

  it("calls streamChatCompletion with correct params", async () => {
    const { result } = renderHook(() =>
      useChat({ provider: "ollama", model: "llama3" }),
    );

    await act(async () => {
      await result.current.sendMessage("Test message");
    });

    expect(mockStreamChatCompletion).toHaveBeenCalledWith(
      {
        provider: "ollama",
        model: "llama3",
        messages: [{ role: "user", content: "Test message" }],
      },
      expect.any(Function), // onChunk
      expect.any(Function), // onDone
      expect.any(Function), // onError
      expect.any(Object),   // AbortSignal
    );
  });

  it("handles streaming error", async () => {
    mockStreamChatCompletion.mockImplementation(
      async (
        _params: unknown,
        _onChunk: unknown,
        _onDone: unknown,
        onError: (msg: string) => void,
      ) => {
        onError("Provider unavailable");
      },
    );

    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(result.current.error).toBe("Provider unavailable");
    expect(result.current.isStreaming).toBe(false);
  });

  it("stopGeneration aborts the stream", async () => {
    let streamOnDone: (() => void) | null = null;

    mockStreamChatCompletion.mockImplementation(
      async (
        _params: unknown,
        _onChunk: unknown,
        onDone: () => void,
        _onError: unknown,
        signal: AbortSignal,
      ) => {
        // Simulate a long-running stream
        streamOnDone = onDone;
        signal.addEventListener("abort", () => {
          onDone();
        });
        // Don't call onDone immediately — wait for abort
        return new Promise<void>((resolve) => {
          signal.addEventListener("abort", resolve);
        });
      },
    );

    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    // Start sending (don't await — it won't resolve until abort)
    let sendPromise: Promise<void>;
    act(() => {
      sendPromise = result.current.sendMessage("Hello");
    });

    // Stop generation
    act(() => {
      result.current.stopGeneration();
    });

    await act(async () => {
      await sendPromise!;
    });

    expect(result.current.isStreaming).toBe(false);
  });

  it("setMessages allows setting messages externally", () => {
    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    const externalMessages: ChatMessage[] = [
      {
        id: "msg-1",
        role: "user",
        content: "Previous message",
        timestamp: "2024-01-15T10:00:00.000Z",
      },
      {
        id: "msg-2",
        role: "assistant",
        content: "Previous response",
        timestamp: "2024-01-15T10:00:01.000Z",
      },
    ];

    act(() => {
      result.current.setMessages(externalMessages);
    });

    expect(result.current.messages).toEqual(externalMessages);
    expect(result.current.error).toBeNull();
  });

  it("clearMessages resets messages and error", async () => {
    mockStreamChatCompletion.mockImplementation(
      async (
        _params: unknown,
        _onChunk: unknown,
        onDone: () => void,
        _onError: unknown,
      ) => {
        onDone();
      },
    );

    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(result.current.messages).toHaveLength(2);

    act(() => {
      result.current.clearMessages();
    });

    expect(result.current.messages).toEqual([]);
    expect(result.current.error).toBeNull();
  });

  it("clears previous error when sending a new message", async () => {
    // First call: error
    mockStreamChatCompletion.mockImplementationOnce(
      async (
        _params: unknown,
        _onChunk: unknown,
        _onDone: unknown,
        onError: (msg: string) => void,
      ) => {
        onError("Some error");
      },
    );

    const { result } = renderHook(() =>
      useChat({ provider: "openrouter", model: "gpt-4o" }),
    );

    await act(async () => {
      await result.current.sendMessage("Hello");
    });

    expect(result.current.error).toBe("Some error");

    // Second call: success
    mockStreamChatCompletion.mockImplementationOnce(
      async (
        _params: unknown,
        _onChunk: unknown,
        onDone: () => void,
      ) => {
        onDone();
      },
    );

    await act(async () => {
      await result.current.sendMessage("Hello again");
    });

    expect(result.current.error).toBeNull();
  });
});
