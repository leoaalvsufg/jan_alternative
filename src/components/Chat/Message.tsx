/**
 * Message — Componente de mensagem individual.
 *
 * Mensagens do usuário: alinhadas à direita com fundo azul.
 * Mensagens do assistente: alinhadas à esquerda com fundo cinza escuro,
 * com renderização Markdown (react-markdown + rehype-highlight).
 *
 * Requisitos: 2.2, 3.3, 3.6
 */

import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import type { ChatMessage } from "../../types";

export interface MessageProps {
  message: ChatMessage;
}

export default function Message({ message }: MessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex ${isUser ? "justify-end" : "justify-start"} mb-4`}
      role="article"
      aria-label={isUser ? "Mensagem do usuário" : "Mensagem do assistente"}
    >
      <div
        className={`max-w-[80%] rounded-lg px-4 py-3 ${
          isUser
            ? "bg-blue-600 text-white rounded-br-sm"
            : "bg-dark-700 text-dark-100 rounded-bl-sm"
        }`}
      >
        {isUser ? (
          <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
        ) : (
          <div className="prose text-sm text-dark-100 max-w-none break-words">
            <ReactMarkdown rehypePlugins={[rehypeHighlight]}>
              {message.content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}
