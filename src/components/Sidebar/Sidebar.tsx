import type { ConversationMeta } from "../../types";
import ConversationItem from "./ConversationItem";

interface SidebarProps {
  conversations: ConversationMeta[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  onOpenSettings: () => void;
}

export default function Sidebar({
  conversations,
  activeConversationId,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  isOpen,
  onToggle,
  onOpenSettings,
}: SidebarProps) {
  const sidebarContent = (
    <>
      {/* New conversation button */}
      <div className="p-3 border-b border-dark-700">
        <button
          onClick={onNewConversation}
          className="flex items-center gap-2 w-full px-3 py-2.5 rounded-md text-sm text-dark-200 hover:bg-dark-800 hover:text-dark-100 transition-colors border border-dark-600 hover:border-dark-500"
          aria-label="Nova Conversa"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4 shrink-0"
            aria-hidden="true"
          >
            <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
          </svg>
          Nova Conversa
        </button>
      </div>

      {/* Conversation list */}
      <nav aria-label="Conversas" className="flex-1 overflow-y-auto p-2">
        {conversations.length === 0 ? (
          <p className="text-dark-500 text-sm text-center py-4">
            Nenhuma conversa ainda
          </p>
        ) : (
          <ul role="list" className="space-y-0.5">
            {conversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === activeConversationId}
                onSelect={onSelectConversation}
                onDelete={onDeleteConversation}
              />
            ))}
          </ul>
        )}
      </nav>

      {/* Settings button at bottom */}
      <div className="p-3 border-t border-dark-700">
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 w-full px-3 py-2 rounded-md text-sm text-dark-400 hover:bg-dark-800 hover:text-dark-200 transition-colors"
          aria-label="Abrir configurações"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4 shrink-0"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M7.84 1.804A1 1 0 018.82 1h2.36a1 1 0 01.98.804l.331 1.652a6.993 6.993 0 011.929 1.115l1.598-.54a1 1 0 011.186.447l1.18 2.044a1 1 0 01-.205 1.251l-1.267 1.113a7.047 7.047 0 010 2.228l1.267 1.113a1 1 0 01.206 1.25l-1.18 2.045a1 1 0 01-1.187.447l-1.598-.54a6.993 6.993 0 01-1.929 1.115l-.33 1.652a1 1 0 01-.98.804H8.82a1 1 0 01-.98-.804l-.331-1.652a6.993 6.993 0 01-1.929-1.115l-1.598.54a1 1 0 01-1.186-.447l-1.18-2.044a1 1 0 01.205-1.251l1.267-1.114a7.05 7.05 0 010-2.227L1.821 7.773a1 1 0 01-.206-1.25l1.18-2.045a1 1 0 011.187-.447l1.598.54A6.993 6.993 0 017.51 3.456l.33-1.652zM10 13a3 3 0 100-6 3 3 0 000 6z"
              clipRule="evenodd"
            />
          </svg>
          Configurações
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Hamburger toggle button — visible only on mobile */}
      <button
        onClick={onToggle}
        className="fixed top-3 left-3 z-50 p-2 rounded-md bg-dark-800 text-dark-200 hover:bg-dark-700 hover:text-dark-100 transition-colors md:hidden"
        aria-label={isOpen ? "Fechar barra lateral" : "Abrir barra lateral"}
        aria-expanded={isOpen}
        aria-controls="sidebar"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-5 h-5"
          aria-hidden="true"
        >
          {isOpen ? (
            <path
              fillRule="evenodd"
              d="M4.28 3.22a.75.75 0 00-1.06 1.06L8.94 10l-5.72 5.72a.75.75 0 101.06 1.06L10 11.06l5.72 5.72a.75.75 0 101.06-1.06L11.06 10l5.72-5.72a.75.75 0 00-1.06-1.06L10 8.94 4.28 3.22z"
              clipRule="evenodd"
            />
          ) : (
            <path
              fillRule="evenodd"
              d="M2 4.75A.75.75 0 012.75 4h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 4.75zm0 5A.75.75 0 012.75 9h14.5a.75.75 0 010 1.5H2.75A.75.75 0 012 9.75zm0 5a.75.75 0 01.75-.75h14.5a.75.75 0 010 1.5H2.75a.75.75 0 01-.75-.75z"
              clipRule="evenodd"
            />
          )}
        </svg>
      </button>

      {/* Backdrop overlay — visible only on mobile when sidebar is open */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={onToggle}
          aria-hidden="true"
        />
      )}

      {/* Sidebar panel */}
      <aside
        id="sidebar"
        role="complementary"
        aria-label="Barra lateral de conversas"
        className={`
          fixed inset-y-0 left-0 z-40 w-64 bg-dark-950 flex flex-col border-r border-dark-700
          transform transition-transform duration-200 ease-in-out
          md:relative md:translate-x-0 md:transition-none
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {sidebarContent}
      </aside>
    </>
  );
}
