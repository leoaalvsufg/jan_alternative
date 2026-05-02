/**
 * ConnectionTest — Botão de verificação de conexão com provedor LLM.
 *
 * Estados: idle (botão), loading (spinner + desabilitado),
 * success (verde + mensagem), error (vermelho + mensagem).
 *
 * Requisitos: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6
 */

import { useState } from "react";

export interface ConnectionTestProps {
  /** Função que testa a conexão e retorna resultado. */
  onTest: () => Promise<{ success: boolean; message: string; modelCount?: number }>;
  /** Rótulo do provedor (ex: "OpenRouter"). */
  providerLabel: string;
}

type TestState = "idle" | "loading" | "success" | "error";

export default function ConnectionTest({ onTest, providerLabel }: ConnectionTestProps) {
  const [state, setState] = useState<TestState>("idle");
  const [message, setMessage] = useState<string>("");
  const [modelCount, setModelCount] = useState<number | undefined>(undefined);

  const handleTest = async () => {
    setState("loading");
    setMessage("");
    setModelCount(undefined);

    try {
      const result = await onTest();
      if (result.success) {
        setState("success");
        setMessage(result.message || "Conexão bem-sucedida");
        setModelCount(result.modelCount);
      } else {
        setState("error");
        setMessage(result.message || "Falha na conexão");
      }
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Erro desconhecido");
    }
  };

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={handleTest}
        disabled={state === "loading"}
        aria-label={`Verificar conexão ${providerLabel}`}
        className="px-4 py-2 text-sm font-medium rounded-md bg-dark-700 text-dark-100 hover:bg-dark-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {state === "loading" ? (
          <span className="flex items-center gap-2">
            <svg
              className="animate-spin h-4 w-4"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            Verificando...
          </span>
        ) : (
          "Verificar conexão"
        )}
      </button>

      {state === "success" && (
        <div role="status" className="mt-2 flex items-center gap-2 text-sm text-green-400">
          <svg className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
          <span>
            {message}
            {modelCount !== undefined && ` (${modelCount} modelos)`}
          </span>
        </div>
      )}

      {state === "error" && (
        <div role="alert" className="mt-2 flex items-center gap-2 text-sm text-red-400">
          <svg className="h-4 w-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
          <span>{message}</span>
        </div>
      )}
    </div>
  );
}
