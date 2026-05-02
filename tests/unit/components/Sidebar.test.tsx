import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import Sidebar from "../../../src/components/Sidebar/Sidebar";
import ConversationItem from "../../../src/components/Sidebar/ConversationItem";
import type { ConversationMeta } from "../../../src/types";

const makeConversation = (
  overrides: Partial<ConversationMeta> = {},
): ConversationMeta => ({
  id: "conv-1",
  title: "Primeira conversa",
  model: "gpt-4o",
  provider: "openrouter",
  updatedAt: "2024-01-15T10:30:00.000Z",
  ...overrides,
});

const defaultSidebarProps = {
  conversations: [] as ConversationMeta[],
  activeConversationId: null as string | null,
  onSelectConversation: vi.fn(),
  onNewConversation: vi.fn(),
  onDeleteConversation: vi.fn(),
  isOpen: true,
  onToggle: vi.fn(),
  onOpenSettings: vi.fn(),
};

// ---------------------------------------------------------------------------
// ConversationItem
// ---------------------------------------------------------------------------

describe("ConversationItem", () => {
  it("renders conversation title", () => {
    const conv = makeConversation({ title: "Minha conversa de teste" });
    render(
      <ConversationItem
        conversation={conv}
        isActive={false}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText("Minha conversa de teste")).toBeInTheDocument();
  });

  it("shows 'Nova Conversa' when title is empty", () => {
    const conv = makeConversation({ title: "" });
    render(
      <ConversationItem
        conversation={conv}
        isActive={false}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText("Nova Conversa")).toBeInTheDocument();
  });

  it("calls onSelect when clicked", () => {
    const onSelect = vi.fn();
    const conv = makeConversation({ id: "abc-123" });
    render(
      <ConversationItem
        conversation={conv}
        isActive={false}
        onSelect={onSelect}
        onDelete={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText(conv.title));
    expect(onSelect).toHaveBeenCalledWith("abc-123");
  });

  it("calls onDelete when delete button is clicked", () => {
    const onDelete = vi.fn();
    const conv = makeConversation({ id: "abc-123", title: "Test" });
    render(
      <ConversationItem
        conversation={conv}
        isActive={false}
        onSelect={vi.fn()}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(screen.getByLabelText("Excluir conversa: Test"));
    expect(onDelete).toHaveBeenCalledWith("abc-123");
  });

  it("has aria-current when active", () => {
    const conv = makeConversation();
    render(
      <ConversationItem
        conversation={conv}
        isActive={true}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText(conv.title)).toHaveAttribute("aria-current", "true");
  });

  it("does not have aria-current when inactive", () => {
    const conv = makeConversation();
    render(
      <ConversationItem
        conversation={conv}
        isActive={false}
        onSelect={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    expect(screen.getByText(conv.title)).not.toHaveAttribute("aria-current");
  });
});

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

describe("Sidebar", () => {
  it("renders 'Nova Conversa' button", () => {
    render(<Sidebar {...defaultSidebarProps} />);
    expect(screen.getByLabelText("Nova Conversa")).toBeInTheDocument();
  });

  it("calls onNewConversation when button is clicked", () => {
    const onNew = vi.fn();
    render(<Sidebar {...defaultSidebarProps} onNewConversation={onNew} />);
    fireEvent.click(screen.getByLabelText("Nova Conversa"));
    expect(onNew).toHaveBeenCalledOnce();
  });

  it("renders empty state when no conversations", () => {
    render(<Sidebar {...defaultSidebarProps} conversations={[]} />);
    expect(screen.getByText("Nenhuma conversa ainda")).toBeInTheDocument();
  });

  it("renders conversation list", () => {
    const conversations = [
      makeConversation({ id: "1", title: "Conversa A" }),
      makeConversation({ id: "2", title: "Conversa B" }),
    ];
    render(<Sidebar {...defaultSidebarProps} conversations={conversations} />);
    expect(screen.getByText("Conversa A")).toBeInTheDocument();
    expect(screen.getByText("Conversa B")).toBeInTheDocument();
  });

  it("uses semantic nav element with aria-label", () => {
    render(<Sidebar {...defaultSidebarProps} />);
    expect(screen.getByRole("navigation", { name: "Conversas" })).toBeInTheDocument();
  });

  it("renders settings button", () => {
    render(<Sidebar {...defaultSidebarProps} />);
    expect(screen.getByLabelText("Abrir configurações")).toBeInTheDocument();
  });

  it("calls onOpenSettings when settings button is clicked", () => {
    const onSettings = vi.fn();
    render(<Sidebar {...defaultSidebarProps} onOpenSettings={onSettings} />);
    fireEvent.click(screen.getByLabelText("Abrir configurações"));
    expect(onSettings).toHaveBeenCalledOnce();
  });

  it("renders hamburger toggle button", () => {
    render(<Sidebar {...defaultSidebarProps} isOpen={false} />);
    const toggle = screen.getByLabelText("Abrir barra lateral");
    expect(toggle).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("hamburger button shows close label when open", () => {
    render(<Sidebar {...defaultSidebarProps} isOpen={true} />);
    const toggle = screen.getByLabelText("Fechar barra lateral");
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("calls onToggle when hamburger button is clicked", () => {
    const onToggle = vi.fn();
    render(<Sidebar {...defaultSidebarProps} isOpen={false} onToggle={onToggle} />);
    fireEvent.click(screen.getByLabelText("Abrir barra lateral"));
    expect(onToggle).toHaveBeenCalledOnce();
  });

  it("sidebar aside has correct id for aria-controls", () => {
    render(<Sidebar {...defaultSidebarProps} />);
    expect(document.getElementById("sidebar")).toBeInTheDocument();
  });

  it("renders backdrop when open (for mobile overlay)", () => {
    const { container } = render(<Sidebar {...defaultSidebarProps} isOpen={true} />);
    // Backdrop is the div with bg-black/50
    const backdrop = container.querySelector('[aria-hidden="true"]');
    expect(backdrop).toBeInTheDocument();
  });

  it("does not render backdrop when closed", () => {
    const { container } = render(<Sidebar {...defaultSidebarProps} isOpen={false} />);
    const backdrop = container.querySelector('.bg-black\\/50');
    expect(backdrop).not.toBeInTheDocument();
  });
});
