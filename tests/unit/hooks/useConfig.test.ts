import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useConfig } from "../../../src/hooks/useConfig";
import type { AppConfig, ProviderType, ProviderConfig } from "../../../src/types";

// ---------------------------------------------------------------------------
// Mocks for API functions
// ---------------------------------------------------------------------------

const mockFetchConfig = vi.fn<() => Promise<AppConfig>>();
const mockUpdateProviderConfig = vi.fn<
  (provider: ProviderType, config: Partial<ProviderConfig>) => Promise<AppConfig>
>();
const mockVerifyConnection = vi.fn<
  (provider: ProviderType) => Promise<{ success: boolean; message: string; modelCount?: number }>
>();

vi.mock("../../../src/services/api", () => ({
  fetchConfig: (...args: unknown[]) => mockFetchConfig(...(args as [])),
  updateProviderConfig: (...args: unknown[]) =>
    mockUpdateProviderConfig(...(args as [ProviderType, Partial<ProviderConfig>])),
  verifyConnection: (...args: unknown[]) =>
    mockVerifyConnection(...(args as [ProviderType])),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const defaultConfig: AppConfig = {
  openrouter: { apiKey: undefined },
  ollama: { baseUrl: "http://localhost:11434", apiKey: undefined },
};

const updatedConfig: AppConfig = {
  openrouter: { apiKey: "configured" },
  ollama: { baseUrl: "http://localhost:11434", apiKey: undefined },
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("useConfig", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchConfig.mockResolvedValue(defaultConfig);
  });

  it("loads config on mount", async () => {
    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockFetchConfig).toHaveBeenCalledOnce();
    expect(result.current.config).toEqual(defaultConfig);
  });

  it("sets loading to true while fetching config", async () => {
    let resolvePromise: (value: AppConfig) => void;
    mockFetchConfig.mockReturnValue(
      new Promise((resolve) => { resolvePromise = resolve; }),
    );

    const { result } = renderHook(() => useConfig());

    expect(result.current.loading).toBe(true);

    await act(async () => {
      resolvePromise!(defaultConfig);
    });

    expect(result.current.loading).toBe(false);
  });

  it("saveProviderConfig updates config via API", async () => {
    mockUpdateProviderConfig.mockResolvedValue(updatedConfig);

    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await act(async () => {
      await result.current.saveProviderConfig("openrouter", {
        apiKey: "sk-or-test",
      });
    });

    expect(mockUpdateProviderConfig).toHaveBeenCalledWith("openrouter", {
      apiKey: "sk-or-test",
    });
    expect(result.current.config).toEqual(updatedConfig);
  });

  it("saveProviderConfig throws on API error", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockUpdateProviderConfig.mockRejectedValue(new Error("Save failed"));

    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    await expect(
      act(async () => {
        await result.current.saveProviderConfig("openrouter", {
          apiKey: "bad-key",
        });
      }),
    ).rejects.toThrow("Save failed");

    consoleSpy.mockRestore();
  });

  it("testConnection returns success result", async () => {
    mockVerifyConnection.mockResolvedValue({
      success: true,
      message: "Conexão bem-sucedida",
      modelCount: 5,
    });

    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let connectionResult: { success: boolean; message: string; modelCount?: number };
    await act(async () => {
      connectionResult = await result.current.testConnection("openrouter");
    });

    expect(connectionResult!).toEqual({
      success: true,
      message: "Conexão bem-sucedida",
      modelCount: 5,
    });
  });

  it("testConnection returns failure result on API error", async () => {
    mockVerifyConnection.mockRejectedValue(new Error("Connection refused"));

    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    let connectionResult: { success: boolean; message: string };
    await act(async () => {
      connectionResult = await result.current.testConnection("ollama");
    });

    expect(connectionResult!).toEqual({
      success: false,
      message: "Connection refused",
    });
  });

  it("handles fetch config error gracefully on mount", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockFetchConfig.mockRejectedValue(new Error("Network error"));

    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(result.current.config).toBeNull();
    expect(consoleSpy).toHaveBeenCalledWith(
      "Erro ao carregar configuração:",
      expect.any(Error),
    );
    consoleSpy.mockRestore();
  });

  it("loadConfig can be called manually to refresh", async () => {
    const { result } = renderHook(() => useConfig());

    await waitFor(() => {
      expect(result.current.loading).toBe(false);
    });

    expect(mockFetchConfig).toHaveBeenCalledOnce();

    // Update mock to return different data
    mockFetchConfig.mockResolvedValue(updatedConfig);

    await act(async () => {
      await result.current.loadConfig();
    });

    expect(mockFetchConfig).toHaveBeenCalledTimes(2);
    expect(result.current.config).toEqual(updatedConfig);
  });
});
