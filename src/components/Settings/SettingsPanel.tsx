/**
 * SettingsPanel — Modal overlay de configuração de provedores LLM.
 *
 * Acessível via ícone de engrenagem. Contém seções para cada provedor
 * (OpenRouter e Ollama Cloud), cada uma com ProviderConfig + ConnectionTest.
 *
 * Requisitos: 4.1, 5.1
 */

import type { AppConfig, ProviderType, ProviderConfig as ProviderConfigType } from "../../types";
import ProviderConfig from "./ProviderConfig";
import ConnectionTest from "./ConnectionTest";

export interface SettingsPanelProps {
  /** Se o painel está aberto. */
  isOpen: boolean;
  /** Callback para fechar o painel. */
  onClose: () => void;
  /** Configuração pública atual da aplicação. */
  config: AppConfig | null;
  /** Callback para salvar configuração de um provedor. */
  onSaveConfig: (provider: ProviderType, config: Partial<ProviderConfigType>) => void;
  /** Callback para testar conexão com um provedor. */
  onTestConnection: (
    provider: ProviderType,
  ) => Promise<{ success: boolean; message: string; modelCount?: number }>;
}

export default function SettingsPanel({
  isOpen,
  onClose,
  config,
  onSaveConfig,
  onTestConnection,
}: SettingsPanelProps) {
  if (!isOpen) return null;

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
      onClick={handleBackdropClick}
      onKeyDown={handleKeyDown}
      role="dialog"
      aria-modal="true"
      aria-label="Configurações"
    >
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-dark-900 border border-dark-700 rounded-lg shadow-xl p-6">
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar configurações"
          className="absolute top-4 right-4 text-dark-400 hover:text-dark-100 transition-colors"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2 className="text-lg font-semibold text-dark-100 mb-6">Configurações</h2>

        {/* OpenRouter section */}
        <section aria-label="Configuração OpenRouter" className="mb-8">
          <h3 className="text-md font-medium text-dark-200 mb-3 border-b border-dark-700 pb-2">
            OpenRouter
          </h3>
          <ProviderConfig
            provider="openrouter"
            config={
              config?.openrouter
                ? {
                    apiKeyConfigured: !!(config.openrouter as Record<string, unknown>).apiKeyConfigured,
                  }
                : null
            }
            onSave={(cfg) => onSaveConfig("openrouter", cfg)}
            providerLabel="OpenRouter"
          />
          <ConnectionTest
            onTest={() => onTestConnection("openrouter")}
            providerLabel="OpenRouter"
          />
        </section>

        {/* Ollama Cloud section */}
        <section aria-label="Configuração Ollama Cloud" className="mb-4">
          <h3 className="text-md font-medium text-dark-200 mb-3 border-b border-dark-700 pb-2">
            Ollama Cloud
          </h3>
          <ProviderConfig
            provider="ollama"
            config={
              config?.ollama
                ? {
                    apiKeyConfigured: !!(config.ollama as Record<string, unknown>).apiKeyConfigured,
                    baseUrl: (config.ollama as Record<string, unknown>).baseUrl as string | undefined,
                  }
                : null
            }
            onSave={(cfg) => onSaveConfig("ollama", cfg)}
            providerLabel="Ollama Cloud"
          />
          <ConnectionTest
            onTest={() => onTestConnection("ollama")}
            providerLabel="Ollama Cloud"
          />
        </section>
      </div>
    </div>
  );
}
