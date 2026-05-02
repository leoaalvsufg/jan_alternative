/**
 * ModelSelector — Dropdown de seleção de modelo agrupado por provedor.
 *
 * Exibido no cabeçalho da área de chat. Agrupa modelos por provedor
 * e mostra o nome do modelo selecionado de forma visível.
 *
 * Requisitos: 6.1, 6.2, 6.3, 6.4
 */

import { useState, useRef, useEffect } from "react";
import type { ModelInfo, ProviderType } from "../../types";

export interface ModelSelectorProps {
  groupedModels: Record<string, ModelInfo[]>;
  selectedModel: { model: string; provider: ProviderType } | null;
  onSelectModel: (model: string, provider: ProviderType) => void;
  loading: boolean;
}

/** Rótulos legíveis para cada provedor. */
const providerLabels: Record<string, string> = {
  openrouter: "OpenRouter",
  ollama: "Ollama Cloud",
};

export default function ModelSelector({
  groupedModels,
  selectedModel,
  onSelectModel,
  loading,
}: ModelSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Fecha o dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const providerKeys = Object.keys(groupedModels);
  const hasModels = providerKeys.some((k) => groupedModels[k].length > 0);

  // Resolve o nome legível do modelo selecionado
  const selectedDisplayName = (() => {
    if (!selectedModel) return null;
    for (const models of Object.values(groupedModels)) {
      const found = models.find(
        (m) => m.id === selectedModel.model && m.provider === selectedModel.provider,
      );
      if (found) return found.name;
    }
    return selectedModel.model;
  })();

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        disabled={loading}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label="Selecionar modelo"
        className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm bg-dark-800 hover:bg-dark-700 text-dark-200 hover:text-dark-100 transition-colors border border-dark-600 hover:border-dark-500 disabled:opacity-50 disabled:cursor-not-allowed min-w-[180px]"
      >
        {/* Model icon */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-4 h-4 shrink-0"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M10 1a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 1zM5.05 3.05a.75.75 0 011.06 0l1.062 1.06A.75.75 0 116.11 5.173L5.05 4.11a.75.75 0 010-1.06zm9.9 0a.75.75 0 010 1.06l-1.06 1.062a.75.75 0 01-1.062-1.061l1.061-1.06a.75.75 0 011.06 0zM10 7a3 3 0 100 6 3 3 0 000-6zm-6.25 3a.75.75 0 01-.75-.75h-1.5a.75.75 0 010 1.5h1.5A.75.75 0 013.75 10zm14.5 0a.75.75 0 01-.75.75h-1.5a.75.75 0 010-1.5h1.5a.75.75 0 01.75.75zM5.05 16.95a.75.75 0 011.06 0l1.06-1.06a.75.75 0 10-1.06-1.062l-1.06 1.061a.75.75 0 000 1.06zm9.9 0a.75.75 0 010-1.06l-1.06-1.06a.75.75 0 10-1.062 1.06l1.061 1.06a.75.75 0 001.06 0zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15z"
            clipRule="evenodd"
          />
        </svg>

        <span className="truncate flex-1 text-left" data-testid="selected-model-name">
          {loading
            ? "Carregando modelos..."
            : selectedDisplayName ?? "Selecionar modelo"}
        </span>

        {/* Chevron */}
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className={`w-4 h-4 shrink-0 transition-transform ${isOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.22 8.22a.75.75 0 011.06 0L10 11.94l3.72-3.72a.75.75 0 111.06 1.06l-4.25 4.25a.75.75 0 01-1.06 0L5.22 9.28a.75.75 0 010-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <ul
          role="listbox"
          aria-label="Modelos disponíveis"
          className="absolute top-full left-0 mt-1 w-72 max-h-80 overflow-y-auto rounded-md bg-dark-800 border border-dark-600 shadow-lg z-50"
        >
          {!hasModels && (
            <li className="px-3 py-2 text-sm text-dark-500">
              Nenhum modelo disponível
            </li>
          )}

          {providerKeys.map((provider) => {
            const models = groupedModels[provider];
            if (!models || models.length === 0) return null;

            return (
              <li key={provider} role="group" aria-label={providerLabels[provider] ?? provider}>
                {/* Provider group header */}
                <div className="px-3 py-1.5 text-xs font-semibold text-dark-400 uppercase tracking-wider bg-dark-850 sticky top-0">
                  {providerLabels[provider] ?? provider}
                </div>

                <ul role="group">
                  {models.map((model) => {
                    const isSelected =
                      selectedModel?.model === model.id &&
                      selectedModel?.provider === model.provider;

                    return (
                      <li
                        key={`${model.provider}-${model.id}`}
                        role="option"
                        aria-selected={isSelected}
                        className={`px-3 py-2 text-sm cursor-pointer transition-colors ${
                          isSelected
                            ? "bg-blue-600/20 text-blue-400"
                            : "text-dark-200 hover:bg-dark-700 hover:text-dark-100"
                        }`}
                        onClick={() => {
                          onSelectModel(model.id, model.provider);
                          setIsOpen(false);
                        }}
                      >
                        <span className="block truncate">{model.name}</span>
                        <span className="block text-xs text-dark-500 truncate">
                          {model.id}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
