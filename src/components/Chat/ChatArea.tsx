/**
 * ChatArea — Área principal de chat compondo ModelSelector, MessageList e MessageInput.
 *
 * Exibe mensagem de erro descritiva quando o provedor retornar erro.
 *
 * Requisitos: 2.2, 3.7
 */

import type { ChatMessage, ModelInfo, ProviderType } from "../../types";
import ModelSelector from "./ModelSelector";
import MessageList from "./MessageList";
import MessageInput from "./MessageInput";

export interface ChatAreaProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  error: string | null;
  groupedModels: Record<string, ModelInfo[]>;
  selectedModel: { model: string; provider: ProviderType } | null;
  onSelectModel: (model: string, provider: ProviderType) => void;
  onSendMessage: (content: string) => void;
  onStopGeneration: () => void;
  modelsLoading: boolean;
}

export default function ChatArea({
  messages,
  isStreaming,
  error,
  groupedModels,
  selectedModel,
  onSelectModel,
  onSendMessage,
  onStopGeneration,
  modelsLoading,
}: ChatAreaProps) {
  return (
    <section
      className="flex-1 flex flex-col min-w-0"
      aria-label="Área de chat"
    >
      {/* Header with model selector */}
      <header className="flex items-center justify-between px-4 py-3 border-b border-dark-700 bg-dark-900">
        <ModelSelector
          groupedModels={groupedModels}
          selectedModel={selectedModel}
          onSelectModel={onSelectModel}
          loading={modelsLoading}
        />
      </header>

      {/* Messages area */}
      <MessageList messages={messages} />

      {/* Error display */}
      {error && (
        <div
          role="alert"
          className="mx-4 mb-2 px-4 py-3 rounded-lg bg-red-900/30 border border-red-700/50 text-red-400 text-sm flex items-start gap-2"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-5 h-5 shrink-0 mt-0.5"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
              clipRule="evenodd"
            />
          </svg>
          <span>{error}</span>
        </div>
      )}

      {/* Message input */}
      <MessageInput
        onSendMessage={onSendMessage}
        isStreaming={isStreaming}
        onStopGeneration={onStopGeneration}
        disabled={!selectedModel}
      />
    </section>
  );
}
