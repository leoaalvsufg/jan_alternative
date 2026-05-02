/**
 * ProviderConfig — Formulário de configuração de um provedor LLM.
 *
 * Para OpenRouter: campo de chave de API.
 * Para Ollama: campo de URL base + chave de API opcional.
 * Indica quando a chave já está configurada sem exibir o valor.
 *
 * Requisitos: 4.1, 4.2, 5.1, 5.2, 9.3
 */

import { useState, useCallback } from "react";
import type { ProviderType, ProviderConfig as ProviderConfigType } from "../../types";

export interface ProviderConfigProps {
  /** Tipo do provedor. */
  provider: ProviderType;
  /** Configuração pública atual (apiKeyConfigured, baseUrl). */
  config: {
    apiKeyConfigured?: boolean;
    baseUrl?: string;
  } | null;
  /** Callback para salvar a configuração. */
  onSave: (config: Partial<ProviderConfigType>) => void;
  /** Rótulo do provedor (ex: "OpenRouter"). */
  providerLabel: string;
}

/** Valida se uma string é uma URL válida. */
function isValidUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export default function ProviderConfig({
  provider,
  config,
  onSave,
  providerLabel,
}: ProviderConfigProps) {
  const [apiKey, setApiKey] = useState("");
  const [baseUrl, setBaseUrl] = useState(config?.baseUrl ?? "http://localhost:11434");
  const [isEditingKey, setIsEditingKey] = useState(false);
  const [errors, setErrors] = useState<{ apiKey?: string; baseUrl?: string }>({});

  const apiKeyConfigured = config?.apiKeyConfigured ?? false;

  const validate = useCallback((): boolean => {
    const newErrors: { apiKey?: string; baseUrl?: string } = {};

    // Validate API key if editing or not yet configured (for openrouter, key is required)
    if (isEditingKey || !apiKeyConfigured) {
      if (provider === "openrouter" && !apiKey.trim()) {
        newErrors.apiKey = "Chave de API é obrigatória";
      }
      // For ollama, API key is optional — only validate if user typed something
      if (provider === "ollama" && apiKey.trim() === "" && isEditingKey) {
        // Allow empty — it's optional
      }
    }

    // Validate base URL for ollama
    if (provider === "ollama" && !isValidUrl(baseUrl)) {
      newErrors.baseUrl = "URL inválida";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [apiKey, baseUrl, provider, isEditingKey, apiKeyConfigured]);

  const handleSave = () => {
    if (!validate()) return;

    const configToSave: Partial<ProviderConfigType> = {};

    if (provider === "ollama") {
      configToSave.baseUrl = baseUrl;
    }

    // Only include API key if user is editing it
    if (isEditingKey || !apiKeyConfigured) {
      if (apiKey.trim()) {
        configToSave.apiKey = apiKey.trim();
      }
    }

    onSave(configToSave);
    setApiKey("");
    setIsEditingKey(false);
  };

  return (
    <div className="space-y-4">
      {/* Base URL — only for Ollama */}
      {provider === "ollama" && (
        <div>
          <label
            htmlFor={`${provider}-base-url`}
            className="block text-sm font-medium text-dark-200 mb-1"
          >
            URL Base
          </label>
          <input
            id={`${provider}-base-url`}
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            placeholder="http://localhost:11434"
            className="w-full px-3 py-2 bg-dark-800 border border-dark-600 rounded-md text-dark-100 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
          {errors.baseUrl && (
            <p className="mt-1 text-sm text-red-400" role="alert">
              {errors.baseUrl}
            </p>
          )}
        </div>
      )}

      {/* API Key */}
      <div>
        <label
          htmlFor={`${provider}-api-key`}
          className="block text-sm font-medium text-dark-200 mb-1"
        >
          Chave de API{provider === "ollama" ? " (opcional)" : ""}
        </label>

        {apiKeyConfigured && !isEditingKey ? (
          <div className="flex items-center gap-3">
            <span className="text-sm text-green-400 flex items-center gap-1">
              <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
              Chave configurada ✓
            </span>
            <button
              type="button"
              onClick={() => setIsEditingKey(true)}
              className="text-sm text-blue-400 hover:text-blue-300 underline"
              aria-label={`Atualizar chave de API ${providerLabel}`}
            >
              Atualizar
            </button>
          </div>
        ) : (
          <>
            <input
              id={`${provider}-api-key`}
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={
                provider === "openrouter"
                  ? "sk-or-..."
                  : "Chave de API (opcional)"
              }
              className="w-full px-3 py-2 bg-dark-800 border border-dark-600 rounded-md text-dark-100 placeholder-dark-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {errors.apiKey && (
              <p className="mt-1 text-sm text-red-400" role="alert">
                {errors.apiKey}
              </p>
            )}
          </>
        )}
      </div>

      {/* Save button */}
      <button
        type="button"
        onClick={handleSave}
        aria-label={`Salvar configuração ${providerLabel}`}
        className="px-4 py-2 text-sm font-medium rounded-md bg-blue-600 text-white hover:bg-blue-500 transition-colors"
      >
        Salvar
      </button>
    </div>
  );
}
