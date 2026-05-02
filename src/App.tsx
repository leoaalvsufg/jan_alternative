/**
 * App — Componente raiz da aplicação LLM Chat Web.
 *
 * Integra Sidebar, ChatArea e SettingsPanel com hooks compartilhados.
 * Gerencia o fluxo completo: configurar provedor → selecionar modelo →
 * enviar mensagem → receber resposta → salvar conversa.
 *
 * Requisitos: 1.2, 2.1, 2.2, 2.3, 3.1, 3.7
 */

import { useState, useCallback, useEffect, useRef } from "react";
import Sidebar from "./components/Sidebar/Sidebar";
import ChatArea from "./components/Chat/ChatArea";
import SettingsPanel from "./components/Settings/SettingsPanel";
import { useConversations } from "./hooks/useConversations";
import { useModels } from "./hooks/useModels";
import { useChat } from "./hooks/useChat";
import { useConfig } from "./hooks/useConfig";
import { updateConversation } from "./services/api";
import type { ProviderType } from "./types";

export default function App() {
  // --- UI state ---
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // --- Hooks ---
  const {
    conversations,
    activeConversation,
    createConversation,
    selectConversation,
    deleteConversation,
    refreshConversations,
    setActiveConversation,
  } = useConversations();

  const {
    groupedModels,
    selectedModel,
    loading: modelsLoading,
    loadAllModels,
    selectModel,
  } = useModels();

  const {
    config,
    saveProviderConfig,
    testConnection,
  } = useConfig();

  const {
    messages,
    isStreaming,
    error,
    sendMessage,
    stopGeneration,
    setMessages,
    clearMessages,
  } = useChat({
    provider: selectedModel?.provider ?? null,
    model: selectedModel?.model ?? null,
  });

  // Track previous streaming state to detect when streaming ends
  const prevStreamingRef = useRef(false);

  // --- Load models on mount ---
  useEffect(() => {
    loadAllModels();
  }, [loadAllModels]);

  // --- Sync messages when active conversation changes ---
  useEffect(() => {
    if (activeConversation) {
      setMessages(activeConversation.messages);
      // Restore model selection from conversation
      if (activeConversation.model && activeConversation.provider) {
        selectModel(activeConversation.model, activeConversation.provider);
      }
    } else {
      clearMessages();
    }
  }, [activeConversation?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Save conversation after streaming completes ---
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    prevStreamingRef.current = isStreaming;

    // When streaming transitions from true → false, save the conversation
    if (wasStreaming && !isStreaming && activeConversation && messages.length > 0) {
      const title =
        activeConversation.title === "Nova Conversa" && messages.length > 0
          ? messages[0].content.slice(0, 50)
          : activeConversation.title;

      updateConversation(activeConversation.id, {
        messages,
        title,
        model: selectedModel?.model ?? activeConversation.model,
        provider: selectedModel?.provider ?? activeConversation.provider,
      })
        .then((updated) => {
          setActiveConversation((prev) =>
            prev?.id === updated.id ? updated : prev,
          );
          refreshConversations();
        })
        .catch((err) => {
          console.error("Erro ao salvar conversa:", err);
        });
    }
  }, [isStreaming]); // eslint-disable-line react-hooks/exhaustive-deps

  // --- Handlers ---

  /** Seleciona uma conversa e fecha a sidebar em mobile. */
  const handleSelectConversation = useCallback(
    async (id: string) => {
      await selectConversation(id);
      setSidebarOpen(false);
    },
    [selectConversation],
  );

  /** Cria uma nova conversa e limpa as mensagens. */
  const handleNewConversation = useCallback(async () => {
    await createConversation();
    clearMessages();
    setSidebarOpen(false);
  }, [createConversation, clearMessages]);

  /** Exclui uma conversa. Se era a ativa, limpa as mensagens. */
  const handleDeleteConversation = useCallback(
    async (id: string) => {
      const wasActive = activeConversation?.id === id;
      await deleteConversation(id);
      if (wasActive) {
        clearMessages();
      }
    },
    [deleteConversation, activeConversation?.id, clearMessages],
  );

  /** Envia uma mensagem. Se não há conversa ativa, cria uma primeiro. */
  const handleSendMessage = useCallback(
    async (content: string) => {
      if (!activeConversation) {
        // Create a new conversation first, then send
        await createConversation();
      }
      await sendMessage(content);
    },
    [activeConversation, createConversation, sendMessage],
  );

  /** Salva configuração de um provedor e recarrega modelos. */
  const handleSaveConfig = useCallback(
    async (provider: ProviderType, providerConfig: Partial<import("./types").ProviderConfig>) => {
      await saveProviderConfig(provider, providerConfig);
      // Reload models after config change
      loadAllModels();
    },
    [saveProviderConfig, loadAllModels],
  );

  /** Testa conexão com um provedor. */
  const handleTestConnection = useCallback(
    async (provider: ProviderType) => {
      return testConnection(provider);
    },
    [testConnection],
  );

  return (
    <div className="flex h-screen bg-dark-900 text-dark-100">
      {/* Sidebar */}
      <Sidebar
        conversations={conversations}
        activeConversationId={activeConversation?.id ?? null}
        onSelectConversation={handleSelectConversation}
        onNewConversation={handleNewConversation}
        onDeleteConversation={handleDeleteConversation}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen((prev) => !prev)}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      {/* Main chat area */}
      <ChatArea
        messages={messages}
        isStreaming={isStreaming}
        error={error}
        groupedModels={groupedModels}
        selectedModel={selectedModel}
        onSelectModel={selectModel}
        onSendMessage={handleSendMessage}
        onStopGeneration={stopGeneration}
        modelsLoading={modelsLoading}
      />

      {/* Settings modal */}
      <SettingsPanel
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        config={config}
        onSaveConfig={handleSaveConfig}
        onTestConnection={handleTestConnection}
      />
    </div>
  );
}
