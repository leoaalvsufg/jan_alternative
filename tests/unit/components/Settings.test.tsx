import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SettingsPanel from "../../../src/components/Settings/SettingsPanel";
import ProviderConfig from "../../../src/components/Settings/ProviderConfig";
import ConnectionTest from "../../../src/components/Settings/ConnectionTest";
import type { AppConfig } from "../../../src/types";

// ---------------------------------------------------------------------------
// ConnectionTest
// ---------------------------------------------------------------------------

describe("ConnectionTest", () => {
  const defaultProps = {
    onTest: vi.fn().mockResolvedValue({ success: true, message: "Conexão bem-sucedida" }),
    providerLabel: "OpenRouter",
  };

  it("renders verify button in idle state", () => {
    render(<ConnectionTest {...defaultProps} />);
    expect(screen.getByRole("button", { name: "Verificar conexão OpenRouter" })).toBeInTheDocument();
    expect(screen.getByText("Verificar conexão")).toBeInTheDocument();
  });

  it("shows loading state while verifying", async () => {
    let resolveTest!: (value: { success: boolean; message: string }) => void;
    const onTest = vi.fn(
      () => new Promise<{ success: boolean; message: string }>((resolve) => { resolveTest = resolve; }),
    );
    render(<ConnectionTest onTest={onTest} providerLabel="OpenRouter" />);

    fireEvent.click(screen.getByRole("button", { name: "Verificar conexão OpenRouter" }));

    expect(screen.getByText("Verificando...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verificar conexão OpenRouter" })).toBeDisabled();

    resolveTest({ success: true, message: "OK" });
    await waitFor(() => expect(screen.queryByText("Verificando...")).not.toBeInTheDocument());
  });

  it("shows success result with green message", async () => {
    const onTest = vi.fn().mockResolvedValue({
      success: true,
      message: "Conexão bem-sucedida",
      modelCount: 42,
    });
    render(<ConnectionTest onTest={onTest} providerLabel="OpenRouter" />);

    fireEvent.click(screen.getByRole("button", { name: "Verificar conexão OpenRouter" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toBeInTheDocument();
    });
    expect(screen.getByText("Conexão bem-sucedida (42 modelos)")).toBeInTheDocument();
  });

  it("shows error result with red message", async () => {
    const onTest = vi.fn().mockResolvedValue({
      success: false,
      message: "Chave de API inválida",
    });
    render(<ConnectionTest onTest={onTest} providerLabel="OpenRouter" />);

    fireEvent.click(screen.getByRole("button", { name: "Verificar conexão OpenRouter" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText("Chave de API inválida")).toBeInTheDocument();
  });

  it("handles thrown errors gracefully", async () => {
    const onTest = vi.fn().mockRejectedValue(new Error("Network error"));
    render(<ConnectionTest onTest={onTest} providerLabel="Ollama Cloud" />);

    fireEvent.click(screen.getByRole("button", { name: "Verificar conexão Ollama Cloud" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText("Network error")).toBeInTheDocument();
  });

  it("button is re-enabled after test completes", async () => {
    const onTest = vi.fn().mockResolvedValue({ success: true, message: "OK" });
    render(<ConnectionTest onTest={onTest} providerLabel="OpenRouter" />);

    const btn = screen.getByRole("button", { name: "Verificar conexão OpenRouter" });
    fireEvent.click(btn);

    await waitFor(() => expect(btn).not.toBeDisabled());
  });
});

// ---------------------------------------------------------------------------
// ProviderConfig
// ---------------------------------------------------------------------------

describe("ProviderConfig", () => {
  describe("OpenRouter", () => {
    const defaultProps = {
      provider: "openrouter" as const,
      config: null,
      onSave: vi.fn(),
      providerLabel: "OpenRouter",
    };

    it("renders API key input field", () => {
      render(<ProviderConfig {...defaultProps} />);
      expect(screen.getByLabelText("Chave de API")).toBeInTheDocument();
    });

    it("API key input is of type password", () => {
      render(<ProviderConfig {...defaultProps} />);
      const input = screen.getByLabelText("Chave de API");
      expect(input).toHaveAttribute("type", "password");
    });

    it("does not render base URL field for OpenRouter", () => {
      render(<ProviderConfig {...defaultProps} />);
      expect(screen.queryByLabelText("URL Base")).not.toBeInTheDocument();
    });

    it("calls onSave with API key when save is clicked", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      fireEvent.change(screen.getByLabelText("Chave de API"), {
        target: { value: "sk-or-test-key" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração OpenRouter" }));

      expect(onSave).toHaveBeenCalledWith({ apiKey: "sk-or-test-key" });
    });

    it("shows validation error for empty API key on OpenRouter", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração OpenRouter" }));

      expect(screen.getByText("Chave de API é obrigatória")).toBeInTheDocument();
      expect(onSave).not.toHaveBeenCalled();
    });

    it("shows 'Chave configurada ✓' when key is already configured", () => {
      render(
        <ProviderConfig
          {...defaultProps}
          config={{ apiKeyConfigured: true }}
        />,
      );
      expect(screen.getByText("Chave configurada ✓")).toBeInTheDocument();
    });

    it("shows update button when key is configured", () => {
      render(
        <ProviderConfig
          {...defaultProps}
          config={{ apiKeyConfigured: true }}
        />,
      );
      expect(screen.getByRole("button", { name: "Atualizar chave de API OpenRouter" })).toBeInTheDocument();
    });

    it("shows API key input when update button is clicked", () => {
      render(
        <ProviderConfig
          {...defaultProps}
          config={{ apiKeyConfigured: true }}
        />,
      );

      fireEvent.click(screen.getByRole("button", { name: "Atualizar chave de API OpenRouter" }));

      expect(screen.getByLabelText("Chave de API")).toBeInTheDocument();
      expect(screen.queryByText("Chave configurada ✓")).not.toBeInTheDocument();
    });

    it("clears API key input after successful save", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      const input = screen.getByLabelText("Chave de API") as HTMLInputElement;
      fireEvent.change(input, { target: { value: "sk-or-test" } });
      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração OpenRouter" }));

      expect(input.value).toBe("");
    });
  });

  describe("Ollama Cloud", () => {
    const defaultProps = {
      provider: "ollama" as const,
      config: null,
      onSave: vi.fn(),
      providerLabel: "Ollama Cloud",
    };

    it("renders base URL field", () => {
      render(<ProviderConfig {...defaultProps} />);
      expect(screen.getByLabelText("URL Base")).toBeInTheDocument();
    });

    it("renders API key field marked as optional", () => {
      render(<ProviderConfig {...defaultProps} />);
      expect(screen.getByLabelText("Chave de API (opcional)")).toBeInTheDocument();
    });

    it("base URL defaults to http://localhost:11434", () => {
      render(<ProviderConfig {...defaultProps} />);
      const input = screen.getByLabelText("URL Base") as HTMLInputElement;
      expect(input.value).toBe("http://localhost:11434");
    });

    it("calls onSave with baseUrl for Ollama", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      fireEvent.change(screen.getByLabelText("URL Base"), {
        target: { value: "https://my-ollama.example.com" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração Ollama Cloud" }));

      expect(onSave).toHaveBeenCalledWith({ baseUrl: "https://my-ollama.example.com" });
    });

    it("includes API key when provided for Ollama", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      fireEvent.change(screen.getByLabelText("Chave de API (opcional)"), {
        target: { value: "my-ollama-key" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração Ollama Cloud" }));

      expect(onSave).toHaveBeenCalledWith({
        baseUrl: "http://localhost:11434",
        apiKey: "my-ollama-key",
      });
    });

    it("shows validation error for invalid URL", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      fireEvent.change(screen.getByLabelText("URL Base"), {
        target: { value: "not-a-url" },
      });
      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração Ollama Cloud" }));

      expect(screen.getByText("URL inválida")).toBeInTheDocument();
      expect(onSave).not.toHaveBeenCalled();
    });

    it("allows saving without API key for Ollama", () => {
      const onSave = vi.fn();
      render(<ProviderConfig {...defaultProps} onSave={onSave} />);

      fireEvent.click(screen.getByRole("button", { name: "Salvar configuração Ollama Cloud" }));

      expect(onSave).toHaveBeenCalledWith({ baseUrl: "http://localhost:11434" });
    });

    it("shows configured base URL from config", () => {
      render(
        <ProviderConfig
          {...defaultProps}
          config={{ baseUrl: "https://custom.ollama.com", apiKeyConfigured: false }}
        />,
      );
      const input = screen.getByLabelText("URL Base") as HTMLInputElement;
      expect(input.value).toBe("https://custom.ollama.com");
    });
  });
});

// ---------------------------------------------------------------------------
// SettingsPanel
// ---------------------------------------------------------------------------

describe("SettingsPanel", () => {
  const mockConfig: AppConfig = {
    openrouter: { apiKey: undefined },
    ollama: { baseUrl: "http://localhost:11434", apiKey: undefined },
  };

  // Config as returned by the public API (apiKeyConfigured instead of apiKey)
  const publicConfig = {
    openrouter: { apiKeyConfigured: true },
    ollama: { baseUrl: "http://localhost:11434", apiKeyConfigured: false },
  } as unknown as AppConfig;

  const defaultProps = {
    isOpen: true,
    onClose: vi.fn(),
    config: publicConfig,
    onSaveConfig: vi.fn(),
    onTestConnection: vi.fn().mockResolvedValue({ success: true, message: "OK" }),
  };

  it("renders nothing when isOpen is false", () => {
    const { container } = render(<SettingsPanel {...defaultProps} isOpen={false} />);
    expect(container.innerHTML).toBe("");
  });

  it("renders modal when isOpen is true", () => {
    render(<SettingsPanel {...defaultProps} />);
    expect(screen.getByRole("dialog", { name: "Configurações" })).toBeInTheDocument();
  });

  it("renders title 'Configurações'", () => {
    render(<SettingsPanel {...defaultProps} />);
    expect(screen.getByText("Configurações")).toBeInTheDocument();
  });

  it("renders close button", () => {
    render(<SettingsPanel {...defaultProps} />);
    expect(screen.getByRole("button", { name: "Fechar configurações" })).toBeInTheDocument();
  });

  it("calls onClose when close button is clicked", () => {
    const onClose = vi.fn();
    render(<SettingsPanel {...defaultProps} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Fechar configurações" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("calls onClose when backdrop is clicked", () => {
    const onClose = vi.fn();
    render(<SettingsPanel {...defaultProps} onClose={onClose} />);
    // The backdrop is the outer div with role="dialog"
    const dialog = screen.getByRole("dialog", { name: "Configurações" });
    fireEvent.click(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("calls onClose when Escape key is pressed", () => {
    const onClose = vi.fn();
    render(<SettingsPanel {...defaultProps} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Configurações" });
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("renders OpenRouter section", () => {
    render(<SettingsPanel {...defaultProps} />);
    expect(screen.getByText("OpenRouter")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Configuração OpenRouter" })).toBeInTheDocument();
  });

  it("renders Ollama Cloud section", () => {
    render(<SettingsPanel {...defaultProps} />);
    expect(screen.getByText("Ollama Cloud")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Configuração Ollama Cloud" })).toBeInTheDocument();
  });

  it("renders verify connection buttons for both providers", () => {
    render(<SettingsPanel {...defaultProps} />);
    expect(screen.getByRole("button", { name: "Verificar conexão OpenRouter" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Verificar conexão Ollama Cloud" })).toBeInTheDocument();
  });

  it("has aria-modal attribute", () => {
    render(<SettingsPanel {...defaultProps} />);
    const dialog = screen.getByRole("dialog", { name: "Configurações" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
  });

  it("does not close when clicking inside the modal content", () => {
    const onClose = vi.fn();
    render(<SettingsPanel {...defaultProps} onClose={onClose} />);
    // Click on the title text inside the modal
    fireEvent.click(screen.getByText("Configurações"));
    expect(onClose).not.toHaveBeenCalled();
  });

  it("renders with null config without crashing", () => {
    render(<SettingsPanel {...defaultProps} config={null} />);
    expect(screen.getByRole("dialog", { name: "Configurações" })).toBeInTheDocument();
  });
});
