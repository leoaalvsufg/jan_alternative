import type { ConversationMeta } from "../../types";

interface ConversationItemProps {
  conversation: ConversationMeta;
  isActive: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export default function ConversationItem({
  conversation,
  isActive,
  onSelect,
  onDelete,
}: ConversationItemProps) {
  return (
    <li className="group relative">
      <button
        onClick={() => onSelect(conversation.id)}
        className={`w-full text-left px-3 py-2.5 rounded-md text-sm transition-colors truncate pr-9 ${
          isActive
            ? "bg-dark-700 text-dark-100"
            : "text-dark-300 hover:bg-dark-800 hover:text-dark-100"
        }`}
        aria-current={isActive ? "true" : undefined}
        title={conversation.title || "Nova Conversa"}
      >
        {conversation.title || "Nova Conversa"}
      </button>

      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete(conversation.id);
        }}
        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded text-dark-500 hover:text-red-400 hover:bg-dark-700 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
        aria-label={`Excluir conversa: ${conversation.title || "Nova Conversa"}`}
        title="Excluir conversa"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-4 h-4"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
            clipRule="evenodd"
          />
        </svg>
      </button>
    </li>
  );
}
