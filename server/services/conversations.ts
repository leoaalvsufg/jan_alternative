import { promises as fs } from "fs";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import {
  Conversation,
  ConversationMeta,
  ProviderType,
} from "../types.js";

const DATA_DIR = path.resolve("data");
const CONVERSATIONS_DIR = path.join(DATA_DIR, "conversations");

/**
 * Derives a conversation title from the first user message.
 * Truncates to 50 characters if the input is longer.
 */
export function deriveTitle(firstMessage: string): string {
  if (firstMessage.length <= 50) {
    return firstMessage;
  }
  return firstMessage.slice(0, 50);
}

/**
 * Ensures the conversations directory exists, creating it if necessary.
 */
async function ensureConversationsDir(): Promise<void> {
  await fs.mkdir(CONVERSATIONS_DIR, { recursive: true });
}

/**
 * Returns the file path for a conversation by ID.
 */
function conversationPath(id: string): string {
  return path.join(CONVERSATIONS_DIR, `${id}.json`);
}

/**
 * Lists all conversations as metadata (without messages), sorted by
 * `updatedAt` descending (most recent first).
 */
export async function listConversations(): Promise<ConversationMeta[]> {
  await ensureConversationsDir();

  let files: string[];
  try {
    files = await fs.readdir(CONVERSATIONS_DIR);
  } catch {
    return [];
  }

  const jsonFiles = files.filter((f) => f.endsWith(".json"));

  const metas: ConversationMeta[] = [];
  for (const file of jsonFiles) {
    try {
      const data = await fs.readFile(
        path.join(CONVERSATIONS_DIR, file),
        "utf-8"
      );
      const conversation = JSON.parse(data) as Conversation;
      metas.push({
        id: conversation.id,
        title: conversation.title,
        model: conversation.model,
        provider: conversation.provider,
        updatedAt: conversation.updatedAt,
      });
    } catch {
      // skip malformed files
    }
  }

  // Sort by updatedAt descending (most recent first)
  metas.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  return metas;
}

/**
 * Returns a full conversation (with messages) by ID.
 * Throws if the conversation does not exist.
 */
export async function getConversation(id: string): Promise<Conversation> {
  const filePath = conversationPath(id);
  try {
    const data = await fs.readFile(filePath, "utf-8");
    return JSON.parse(data) as Conversation;
  } catch {
    throw new Error(`Conversa não encontrada: ${id}`);
  }
}

/**
 * Creates a new empty conversation and persists it to disk.
 */
export async function createConversation(): Promise<Conversation> {
  await ensureConversationsDir();

  const now = new Date().toISOString();
  const conversation: Conversation = {
    id: uuidv4(),
    title: "Nova conversa",
    model: "",
    provider: "openrouter" as ProviderType,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };

  const filePath = conversationPath(conversation.id);
  // Ensure directory exists and write with retry for race conditions
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  try {
    await fs.writeFile(filePath, JSON.stringify(conversation, null, 2), "utf-8");
  } catch {
    // Retry once if directory was removed between mkdir and writeFile
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, JSON.stringify(conversation, null, 2), "utf-8");
  }

  return conversation;
}

/**
 * Updates an existing conversation with partial data and persists it.
 * Automatically derives the title from the first user message if messages
 * are present and the title hasn't been manually set.
 * Updates the `updatedAt` timestamp.
 */
export async function updateConversation(
  id: string,
  data: Partial<Conversation>
): Promise<Conversation> {
  const existing = await getConversation(id);

  const updated: Conversation = {
    ...existing,
    ...data,
    id: existing.id, // ID is immutable
    createdAt: existing.createdAt, // createdAt is immutable
    updatedAt: new Date().toISOString(),
  };

  // Derive title from first user message if messages exist
  if (updated.messages.length > 0) {
    const firstUserMessage = updated.messages.find((m) => m.role === "user");
    if (firstUserMessage) {
      updated.title = deriveTitle(firstUserMessage.content);
    }
  }

  await fs.writeFile(
    conversationPath(id),
    JSON.stringify(updated, null, 2),
    "utf-8"
  );

  return updated;
}

/**
 * Deletes a conversation by ID.
 * Throws if the conversation does not exist.
 */
export async function deleteConversation(id: string): Promise<void> {
  const filePath = conversationPath(id);
  try {
    await fs.access(filePath);
  } catch {
    throw new Error(`Conversa não encontrada: ${id}`);
  }
  await fs.unlink(filePath);
}
