/**
 * Hook de gerenciamento de conversas — LLM Chat Web
 *
 * Gerencia estado de conversas (listagem, criação, seleção, exclusão)
 * e comunica com a API do backend para persistência.
 */

import { useState, useEffect, useCallback } from "react";
import type { Conversation, ConversationMeta } from "../types";
import {
  fetchConversations,
  createConversation as apiCreateConversation,
  fetchConversation,
  deleteConversation as apiDeleteConversation,
} from "../services/api";

export interface UseConversationsReturn {
  conversations: ConversationMeta[];
  activeConversation: Conversation | null;
  loading: boolean;
  createConversation: () => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  deleteConversation: (id: string) => Promise<void>;
  refreshConversations: () => Promise<void>;
  setActiveConversation: React.Dispatch<React.SetStateAction<Conversation | null>>;
}

export function useConversations(): UseConversationsReturn {
  const [conversations, setConversations] = useState<ConversationMeta[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  /** Busca a lista de conversas da API. */
  const refreshConversations = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchConversations();
      setConversations(list);
    } catch (err) {
      console.error("Erro ao buscar conversas:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Carrega a lista de conversas ao montar o hook. */
  useEffect(() => {
    refreshConversations();
  }, [refreshConversations]);

  /** Cria uma nova conversa via API, adiciona à lista e a seleciona. */
  const createConversation = useCallback(async () => {
    try {
      const newConversation = await apiCreateConversation();

      const meta: ConversationMeta = {
        id: newConversation.id,
        title: newConversation.title,
        model: newConversation.model,
        provider: newConversation.provider,
        updatedAt: newConversation.updatedAt,
      };

      setConversations((prev) => [meta, ...prev]);
      setActiveConversation(newConversation);
    } catch (err) {
      console.error("Erro ao criar conversa:", err);
    }
  }, []);

  /** Busca a conversa completa da API e a define como ativa. */
  const selectConversation = useCallback(async (id: string) => {
    try {
      const conversation = await fetchConversation(id);
      setActiveConversation(conversation);
    } catch (err) {
      console.error("Erro ao selecionar conversa:", err);
    }
  }, []);

  /** Exclui uma conversa via API, remove da lista e limpa a ativa se necessário. */
  const deleteConversation = useCallback(async (id: string) => {
    try {
      await apiDeleteConversation(id);

      setConversations((prev) => prev.filter((c) => c.id !== id));

      setActiveConversation((prev) => (prev?.id === id ? null : prev));
    } catch (err) {
      console.error("Erro ao excluir conversa:", err);
    }
  }, []);

  return {
    conversations,
    activeConversation,
    loading,
    createConversation,
    selectConversation,
    deleteConversation,
    refreshConversations,
    setActiveConversation,
  };
}
