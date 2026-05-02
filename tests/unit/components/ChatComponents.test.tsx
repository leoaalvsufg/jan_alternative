import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ModelSelector from "../../../src/components/Chat/ModelSelector";
import Message from "../../../src/components/Chat/Message";
import MessageList from "../../../src/components/Chat/MessageList";
import MessageInput from "../../../src/components/Chat/MessageInput";
import ChatArea from "../../../src/components/Chat/ChatArea";
import type { ChatMessage, ModelInfo, ProviderType } from "../../../src/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const makeMessage = (overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id: "msg-1",
  role: "user",
  content: "Hello world",
  timestamp: "2024-01-15T10:30:00.000Z",
  ...overrides,
});

const makeModel = (overrides: Partial<ModelInfo> = {}): ModelInfo => ({
  id: "gpt-4o",
  name: "GPT-4o",
  provider: "openrouter",
  ...overrides,
});

const groupedModels: Record<string, ModelInfo[]> = {
  openrouter: [
    makeModel({ id: "gpt-4o", name: "GPT-4o", provider: "openrouter" }),
    makeModel({ id: "claude-3", name: "Claude 3", provider: "openrouter" }),
  ],
  ollama: [
    makeModel({ id: "llama3", name: "Llama 3", provider: "ollama" }),
  ],
};

// ---------------------------------------------------------------------------
// ModelSelector
// ---------------------------------------------------------------------------

describe("ModelSelector", () => {
  const defaultProps = {
    groupedModels,
    selectedModel: null as { model: string; provider: ProviderType } | null,
    onSelectModel: vi.fn(),
    loading: false,
  };

  it("renders the selector button with placeholder text", () => {
    render(<ModelSelector {...defaultProps} />);
    expect(screen.getByText("Selecionar modelo")).toBeInTheDocument();
  });

  it("shows selected model name when a model is selected", () => {
    render(
      <ModelSelector
        {...defaultProps}
        selectedModel={{ model: "gpt-4o", provider: "openrouter" }}
      />,
    );
    expect(screen.getByText("GPT-4o")).toBeInTheDocument();
  });

  it("shows loading text when loading", () => {
    render(<ModelSelector {...defaultProps} loading={true} />);
    expect(screen.getByText("Carregando modelos...")).toBeInTheDocument();
  });

  it("opens dropdown when clicked", () => {
    render(<ModelSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar modelo" }));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("groups models by provider", () => {
    render(<ModelSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar modelo" }));
    expect(screen.getByText("OpenRouter")).toBeInTheDocument();
    expect(screen.getByText("Ollama Cloud")).toBeInTheDocument();
  });

  it("calls onSelectModel when a model is clicked", () => {
    const onSelect = vi.fn();
    render(<ModelSelector {...defaultProps} onSelectModel={onSelect} />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar modelo" }));
    fireEvent.click(screen.getByText("Llama 3"));
    expect(onSelect).toHaveBeenCalledWith("llama3", "ollama");
  });

  it("closes dropdown after selecting a model", () => {
    render(<ModelSelector {...defaultProps} />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar modelo" }));
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Claude 3"));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("has aria-haspopup and aria-expanded attributes", () => {
    render(<ModelSelector {...defaultProps} />);
    const btn = screen.getByRole("button", { name: "Selecionar modelo" });
    expect(btn).toHaveAttribute("aria-haspopup", "listbox");
    expect(btn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(btn);
    expect(btn).toHaveAttribute("aria-expanded", "true");
  });

  it("shows 'Nenhum modelo disponível' when no models", () => {
    render(<ModelSelector {...defaultProps} groupedModels={{}} />);
    fireEvent.click(screen.getByRole("button", { name: "Selecionar modelo" }));
    expect(screen.getByText("Nenhum modelo disponível")).toBeInTheDocument();
  });

  it("button is disabled when loading", () => {
    render(<ModelSelector {...defaultProps} loading={true} />);
    expect(screen.getByRole("button", { name: "Selecionar modelo" })).toBeDisabled();
  });
});

// ---------------------------------------------------------------------------
// Message
// ---------------------------------------------------------------------------

describe("Message", () => {
  it("renders user message with correct content", () => {
    const msg = makeMessage({ role: "user", content: "Hello!" });
    render(<Message message={msg} />);
    expect(screen.getByText("Hello!")).toBeInTheDocument();
  });

  it("renders assistant message with correct content", () => {
    const msg = makeMessage({ role: "assistant", content: "Hi there!" });
    render(<Message message={msg} />);
    expect(screen.getByText("Hi there!")).toBeInTheDocument();
  });

  it("user message has aria-label 'Mensagem do usuário'", () => {
    const msg = makeMessage({ role: "user" });
    render(<Message message={msg} />);
    expect(screen.getByRole("article", { name: "Mensagem do usuário" })).toBeInTheDocument();
  });

  it("assistant message has aria-label 'Mensagem do assistente'", () => {
    const msg = makeMessage({ role: "assistant", content: "Response" });
    render(<Message message={msg} />);
    expect(screen.getByRole("article", { name: "Mensagem do assistente" })).toBeInTheDocument();
  });

  it("renders markdown in assistant messages", () => {
    const msg = makeMessage({ role: "assistant", content: "**bold text**" });
    render(<Message message={msg} />);
    const strong = screen.getByText("bold text");
    expect(strong.tagName).toBe("STRONG");
  });

  it("user message has blue background class", () => {
    const msg = makeMessage({ role: "user", content: "Test" });
    const { container } = render(<Message message={msg} />);
    const bubble = container.querySelector(".bg-blue-600");
    expect(bubble).toBeInTheDocument();
  });

  it("assistant message has dark background class", () => {
    const msg = makeMessage({ role: "assistant", content: "Test" });
    const { container } = render(<Message message={msg} />);
    const bubble = container.querySelector(".bg-dark-700");
    expect(bubble).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// MessageList
// ---------------------------------------------------------------------------

describe("MessageList", () => {
  it("renders empty state when no messages", () => {
    render(<MessageList messages={[]} />);
    expect(screen.getByText("Envie uma mensagem para iniciar a conversa")).toBeInTheDocument();
  });

  it("renders messages", () => {
    const messages = [
      makeMessage({ id: "1", role: "user", content: "Hello" }),
      makeMessage({ id: "2", role: "assistant", content: "Hi!" }),
    ];
    render(<MessageList messages={messages} />);
    expect(screen.getByText("Hello")).toBeInTheDocument();
    expect(screen.getByText("Hi!")).toBeInTheDocument();
  });

  it("has role=log and aria-label for accessibility", () => {
    const messages = [makeMessage()];
    render(<MessageList messages={messages} />);
    expect(screen.getByRole("log", { name: "Mensagens da conversa" })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// MessageInput
// ---------------------------------------------------------------------------

describe("MessageInput", () => {
  const defaultInputProps = {
    onSendMessage: vi.fn(),
    isStreaming: false,
    onStopGeneration: vi.fn(),
    disabled: false,
  };

  it("renders textarea with placeholder", () => {
    render(<MessageInput {...defaultInputProps} />);
    expect(screen.getByPlaceholderText("Digite sua mensagem...")).toBeInTheDocument();
  });

  it("renders send button", () => {
    render(<MessageInput {...defaultInputProps} />);
    expect(screen.getByRole("button", { name: "Enviar mensagem" })).toBeInTheDocument();
  });

  it("calls onSendMessage when form is submitted", () => {
    const onSend = vi.fn();
    render(<MessageInput {...defaultInputProps} onSendMessage={onSend} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    fireEvent.change(textarea, { target: { value: "Hello" } });
    fireEvent.submit(screen.getByRole("form", { name: "Enviar mensagem" }));
    expect(onSend).toHaveBeenCalledWith("Hello");
  });

  it("sends message on Enter key", () => {
    const onSend = vi.fn();
    render(<MessageInput {...defaultInputProps} onSendMessage={onSend} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    fireEvent.change(textarea, { target: { value: "Hello" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
    expect(onSend).toHaveBeenCalledWith("Hello");
  });

  it("does not send on Shift+Enter (allows newline)", () => {
    const onSend = vi.fn();
    render(<MessageInput {...defaultInputProps} onSendMessage={onSend} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    fireEvent.change(textarea, { target: { value: "Hello" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("rejects empty messages", () => {
    const onSend = vi.fn();
    render(<MessageInput {...defaultInputProps} onSendMessage={onSend} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    fireEvent.change(textarea, { target: { value: "" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("rejects whitespace-only messages", () => {
    const onSend = vi.fn();
    render(<MessageInput {...defaultInputProps} onSendMessage={onSend} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    fireEvent.change(textarea, { target: { value: "   " } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("clears input after sending", () => {
    render(<MessageInput {...defaultInputProps} onSendMessage={vi.fn()} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...") as HTMLTextAreaElement;
    fireEvent.change(textarea, { target: { value: "Hello" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
    expect(textarea.value).toBe("");
  });

  it("shows stop button during streaming", () => {
    render(<MessageInput {...defaultInputProps} isStreaming={true} />);
    expect(screen.getByLabelText("Parar geração")).toBeInTheDocument();
  });

  it("calls onStopGeneration when stop button is clicked", () => {
    const onStop = vi.fn();
    render(<MessageInput {...defaultInputProps} isStreaming={true} onStopGeneration={onStop} />);
    fireEvent.click(screen.getByLabelText("Parar geração"));
    expect(onStop).toHaveBeenCalledOnce();
  });

  it("shows streaming indicator during streaming", () => {
    render(<MessageInput {...defaultInputProps} isStreaming={true} />);
    expect(screen.getByText("Gerando resposta...")).toBeInTheDocument();
  });

  it("send button is disabled when disabled prop is true", () => {
    render(<MessageInput {...defaultInputProps} disabled={true} />);
    // The submit button should be disabled
    const buttons = screen.getAllByLabelText("Enviar mensagem");
    const submitBtn = buttons.find((b) => b.tagName === "BUTTON");
    expect(submitBtn).toBeDisabled();
  });

  it("send button is disabled when input is empty", () => {
    render(<MessageInput {...defaultInputProps} />);
    const buttons = screen.getAllByLabelText("Enviar mensagem");
    const submitBtn = buttons.find((b) => b.tagName === "BUTTON");
    expect(submitBtn).toBeDisabled();
  });

  it("does not send on Enter while streaming", () => {
    const onSend = vi.fn();
    render(<MessageInput {...defaultInputProps} isStreaming={true} onSendMessage={onSend} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    fireEvent.change(textarea, { target: { value: "Hello" } });
    fireEvent.keyDown(textarea, { key: "Enter", shiftKey: false });
    expect(onSend).not.toHaveBeenCalled();
  });

  it("uses semantic form element with aria-label", () => {
    render(<MessageInput {...defaultInputProps} />);
    expect(screen.getByRole("form", { name: "Enviar mensagem" })).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ChatArea
// ---------------------------------------------------------------------------

describe("ChatArea", () => {
  const defaultChatAreaProps = {
    messages: [] as ChatMessage[],
    isStreaming: false,
    error: null as string | null,
    groupedModels,
    selectedModel: { model: "gpt-4o", provider: "openrouter" as ProviderType },
    onSelectModel: vi.fn(),
    onSendMessage: vi.fn(),
    onStopGeneration: vi.fn(),
    modelsLoading: false,
  };

  it("renders model selector in header", () => {
    render(<ChatArea {...defaultChatAreaProps} />);
    expect(screen.getByText("GPT-4o")).toBeInTheDocument();
  });

  it("renders message list", () => {
    const messages = [makeMessage({ id: "1", role: "user", content: "Test message" })];
    render(<ChatArea {...defaultChatAreaProps} messages={messages} />);
    expect(screen.getByText("Test message")).toBeInTheDocument();
  });

  it("renders message input", () => {
    render(<ChatArea {...defaultChatAreaProps} />);
    expect(screen.getByPlaceholderText("Digite sua mensagem...")).toBeInTheDocument();
  });

  it("displays error message when error is present", () => {
    render(<ChatArea {...defaultChatAreaProps} error="Chave de API inválida" />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByText("Chave de API inválida")).toBeInTheDocument();
  });

  it("does not display error when error is null", () => {
    render(<ChatArea {...defaultChatAreaProps} error={null} />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("disables input when no model is selected", () => {
    render(<ChatArea {...defaultChatAreaProps} selectedModel={null} />);
    const textarea = screen.getByPlaceholderText("Digite sua mensagem...");
    expect(textarea).toBeDisabled();
  });

  it("has section element with aria-label", () => {
    render(<ChatArea {...defaultChatAreaProps} />);
    expect(screen.getByRole("region", { name: "Área de chat" })).toBeInTheDocument();
  });
});
