/**
 * MessageInput — Campo de entrada de mensagem com suporte a teclado.
 *
 * Enter envia a mensagem, Shift+Enter insere nova linha.
 * Rejeita mensagens vazias ou compostas apenas de espaços.
 * Exibe indicador de carregamento e botão de parar durante streaming.
 * Usa elementos semânticos e atributos ARIA.
 *
 * Requisitos: 2.3, 3.1, 3.4, 3.5, 10.2, 10.3
 */

import { useState, useRef, useCallback, useEffect } from "react";

export interface MessageInputProps {
  onSendMessage: (content: string) => void;
  isStreaming: boolean;
  onStopGeneration: () => void;
  disabled?: boolean;
}

export default function MessageInput({
  onSendMessage,
  isStreaming,
  onStopGeneration,
  disabled = false,
}: MessageInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = "auto";
      textarea.style.height = `${Math.min(textarea.scrollHeight, 200)}px`;
    }
  }, [value]);

  const handleSend = useCallback(() => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setValue("");
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  }, [value, onSendMessage]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!isStreaming && !disabled) {
          handleSend();
        }
      }
    },
    [handleSend, isStreaming, disabled],
  );

  return (
    <div className="border-t border-dark-700 p-4 bg-dark-900">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!isStreaming && !disabled) {
            handleSend();
          }
        }}
        className="flex items-end gap-2 max-w-4xl mx-auto"
        aria-label="Enviar mensagem"
      >
        <label htmlFor="message-input" className="sr-only">
          Mensagem
        </label>
        <textarea
          ref={textareaRef}
          id="message-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Digite sua mensagem..."
          disabled={disabled}
          rows={1}
          aria-label="Campo de mensagem"
          className="flex-1 resize-none rounded-lg bg-dark-800 border border-dark-600 px-4 py-3 text-sm text-dark-100 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
        />

        {isStreaming ? (
          <button
            type="button"
            onClick={onStopGeneration}
            aria-label="Parar geração"
            className="shrink-0 p-3 rounded-lg bg-red-600 hover:bg-red-700 text-white transition-colors"
          >
            {/* Stop icon */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-5 h-5"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M5.25 5.25a.75.75 0 01.75-.75h8a.75.75 0 01.75.75v8a.75.75 0 01-.75.75H6a.75.75 0 01-.75-.75v-8z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        ) : (
          <button
            type="submit"
            disabled={disabled || !value.trim()}
            aria-label="Enviar mensagem"
            className="shrink-0 p-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-blue-600"
          >
            {/* Send icon */}
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-5 h-5"
              aria-hidden="true"
            >
              <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 005.135 9.25h6.115a.75.75 0 010 1.5H5.135a1.5 1.5 0 00-1.442 1.086l-1.414 4.926a.75.75 0 00.826.95 28.896 28.896 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
            </svg>
          </button>
        )}
      </form>

      {/* Streaming indicator */}
      {isStreaming && (
        <div className="flex items-center justify-center gap-2 mt-2 text-xs text-dark-400" aria-live="polite">
          <div className="flex gap-1" aria-hidden="true">
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.3s]" />
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:-0.15s]" />
            <span className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" />
          </div>
          <span>Gerando resposta...</span>
        </div>
      )}
    </div>
  );
}
