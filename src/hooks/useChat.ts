/**
 * Hook de gerenciamento de chat — LLM Chat Web
 *
 * Gerencia estado de mensagens, streaming SSE e erros.
 * Implementa envio de mensagens com streaming e cancelamento via AbortController.
 */

import { useState, useCallback, useRef } from "react";
import { v4 as uuidv4 } from "uuid";
import type { ChatMessage, ProviderType } from "../types";
import { streamChatCompletion } from "../services/api";

export interface UseChatReturn {
  messages: ChatMessage[];
  isStreaming: boolean;
  error: string | null;
  sendMessage: (content: string) => Promise<void>;
  stopGeneration: () => void;
  setMessages: (messages: ChatMessage[]) => void;
  clearMessages: () => void;
}

export interface UseChatParams {
  provider: ProviderType | null;
  model: string | null;
}

export function useChat({ provider, model }: UseChatParams): UseChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  /** Envia uma mensagem do usuário e inicia o streaming da resposta do assistente. */
  const sendMessage = useCallback(
    async (content: string) => {
      if (!provider || !model) {
        setError("Selecione um provedor e modelo antes de enviar mensagens.");
        return;
      }

      setError(null);

      // Cria a mensagem do usuário
      const userMessage: ChatMessage = {
        id: uuidv4(),
        role: "user",
        content,
        timestamp: new Date().toISOString(),
      };

      // Cria a mensagem placeholder do assistente
      const assistantMessage: ChatMessage = {
        id: uuidv4(),
        role: "assistant",
        content: "",
        timestamp: new Date().toISOString(),
      };

      // Adiciona ambas as mensagens ao estado
      const updatedMessages = [...messages, userMessage];
      setMessages([...updatedMessages, assistantMessage]);
      setIsStreaming(true);

      // Cria AbortController para cancelamento
      const controller = new AbortController();
      abortControllerRef.current = controller;

      // Prepara as mensagens para a API (role + content)
      const apiMessages = updatedMessages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      await streamChatCompletion(
        { provider, model, messages: apiMessages },
        // onChunk — acumula tokens na mensagem do assistente
        (token: string) => {
          assistantMessage.content += token;
          setMessages((prev) => {
            const updated = [...prev];
            const lastIdx = updated.length - 1;
            if (lastIdx >= 0 && updated[lastIdx].id === assistantMessage.id) {
              updated[lastIdx] = { ...assistantMessage };
            }
            return updated;
          });
        },
        // onDone
        () => {
          setIsStreaming(false);
          abortControllerRef.current = null;
        },
        // onError
        (errorMsg: string) => {
          setError(errorMsg);
          setIsStreaming(false);
          abortControllerRef.current = null;
        },
        controller.signal,
      );
    },
    [provider, model, messages],
  );

  /** Interrompe a geração atual via AbortController. */
  const stopGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }, []);

  /** Define as mensagens externamente (ex: ao carregar uma conversa). */
  const setMessagesExternal = useCallback((newMessages: ChatMessage[]) => {
    setMessages(newMessages);
    setError(null);
  }, []);

  /** Limpa todas as mensagens. */
  const clearMessages = useCallback(() => {
    setMessages([]);
    setError(null);
  }, []);

  return {
    messages,
    isStreaming,
    error,
    sendMessage,
    stopGeneration,
    setMessages: setMessagesExternal,
    clearMessages,
  };
}
