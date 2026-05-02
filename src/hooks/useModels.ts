/**
 * Hook de gerenciamento de modelos — LLM Chat Web
 *
 * Busca modelos disponíveis de cada provedor configurado,
 * agrupa por provedor e gerencia seleção de modelo.
 */

import { useState, useCallback } from "react";
import type { ModelInfo, ProviderType } from "../types";
import { fetchModels, groupModelsByProvider } from "../services/api";

export interface SelectedModel {
  model: string;
  provider: ProviderType;
}

export interface UseModelsReturn {
  models: ModelInfo[];
  groupedModels: Record<string, ModelInfo[]>;
  selectedModel: SelectedModel | null;
  loading: boolean;
  loadModels: (provider: ProviderType) => Promise<void>;
  loadAllModels: () => Promise<void>;
  selectModel: (model: string, provider: ProviderType) => void;
}

export function useModels(): UseModelsReturn {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [groupedModels, setGroupedModels] = useState<Record<string, ModelInfo[]>>({});
  const [selectedModel, setSelectedModel] = useState<SelectedModel | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  /** Busca modelos de um provedor específico e os mescla com os existentes. */
  const loadModels = useCallback(async (provider: ProviderType) => {
    setLoading(true);
    try {
      const providerModels = await fetchModels(provider);

      setModels((prev) => {
        // Remove modelos antigos deste provedor e adiciona os novos
        const otherModels = prev.filter((m) => m.provider !== provider);
        const merged = [...otherModels, ...providerModels];
        setGroupedModels(groupModelsByProvider(merged));
        return merged;
      });
    } catch (err) {
      console.error(`Erro ao buscar modelos do provedor ${provider}:`, err);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Busca modelos de todos os provedores configurados. */
  const loadAllModels = useCallback(async () => {
    setLoading(true);
    try {
      const providers: ProviderType[] = ["openrouter", "ollama"];
      const results = await Promise.allSettled(
        providers.map((p) => fetchModels(p)),
      );

      const allModels: ModelInfo[] = [];
      for (const result of results) {
        if (result.status === "fulfilled") {
          allModels.push(...result.value);
        }
      }

      setModels(allModels);
      setGroupedModels(groupModelsByProvider(allModels));
    } catch (err) {
      console.error("Erro ao buscar modelos:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Define o modelo selecionado. */
  const selectModel = useCallback((model: string, provider: ProviderType) => {
    setSelectedModel({ model, provider });
  }, []);

  return {
    models,
    groupedModels,
    selectedModel,
    loading,
    loadModels,
    loadAllModels,
    selectModel,
  };
}
