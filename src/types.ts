/**
 * Tipos TypeScript compartilhados do frontend — LLM Chat Web
 */

/** Tipos de provedores de LLM suportados */
export type ProviderType = "openrouter" | "ollama";

/** Mensagem de chat individual */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string; // ISO 8601
}

/** Informações de um modelo de LLM */
export interface ModelInfo {
  id: string;       // ex: "openai/gpt-4o", "llama3.2"
  name: string;     // Nome legível do modelo
  provider: ProviderType;
}

/** Configuração de um provedor individual */
export interface ProviderConfig {
  apiKey?: string;
  baseUrl?: string;  // Apenas para Ollama
}

/** Configuração geral da aplicação */
export interface AppConfig {
  openrouter: ProviderConfig;
  ollama: ProviderConfig;
}

/** Conversa completa com mensagens */
export interface Conversation {
  id: string;          // UUID v4
  title: string;       // Derivado da primeira mensagem (max 50 chars)
  model: string;       // ID do modelo utilizado
  provider: ProviderType;
  messages: ChatMessage[];
  createdAt: string;   // ISO 8601
  updatedAt: string;   // ISO 8601
}

/** Metadados de conversa (sem mensagens, para listagem) */
export interface ConversationMeta {
  id: string;
  title: string;
  model: string;
  provider: ProviderType;
  updatedAt: string;
}
