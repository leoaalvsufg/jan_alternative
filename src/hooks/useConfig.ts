/**
 * Hook de gerenciamento de configuração — LLM Chat Web
 *
 * Gerencia estado de configuração de provedores e comunica
 * com a API do backend para carregar, salvar e testar configurações.
 */

import { useState, useEffect, useCallback } from "react";
import type { AppConfig, ProviderType, ProviderConfig } from "../types";
import {
  fetchConfig,
  updateProviderConfig,
  verifyConnection,
} from "../services/api";

export interface UseConfigReturn {
  config: AppConfig | null;
  loading: boolean;
  loadConfig: () => Promise<void>;
  saveProviderConfig: (
    provider: ProviderType,
    providerConfig: Partial<ProviderConfig>,
  ) => Promise<void>;
  testConnection: (
    provider: ProviderType,
  ) => Promise<{ success: boolean; message: string; modelCount?: number }>;
}

export function useConfig(): UseConfigReturn {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  /** Busca a configuração pública da API. */
  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchConfig();
      setConfig(data);
    } catch (err) {
      console.error("Erro ao carregar configuração:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  /** Carrega a configuração ao montar o hook. */
  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  /** Salva a configuração de um provedor via API e atualiza o estado local. */
  const saveProviderConfig = useCallback(
    async (provider: ProviderType, providerConfig: Partial<ProviderConfig>) => {
      try {
        const updatedConfig = await updateProviderConfig(provider, providerConfig);
        setConfig(updatedConfig);
      } catch (err) {
        console.error(`Erro ao salvar configuração do provedor ${provider}:`, err);
        throw err;
      }
    },
    [],
  );

  /** Testa a conexão com um provedor via API. */
  const testConnection = useCallback(
    async (
      provider: ProviderType,
    ): Promise<{ success: boolean; message: string; modelCount?: number }> => {
      try {
        return await verifyConnection(provider);
      } catch (err) {
        return {
          success: false,
          message:
            err instanceof Error
              ? err.message
              : "Erro desconhecido ao verificar conexão",
        };
      }
    },
    [],
  );

  return {
    config,
    loading,
    loadConfig,
    saveProviderConfig,
    testConnection,
  };
}
